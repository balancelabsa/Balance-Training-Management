import { Router, type IRouter, type Request, type Response, type NextFunction } from "express";
import { eq } from "drizzle-orm";
import { db, settingsTable } from "@workspace/db";
import multer from "multer";
import path from "node:path";
import fs from "node:fs";
import crypto from "node:crypto";
import { z } from "zod";
import { audit } from "../lib/audit";
import { requireRole } from "../middlewares/auth";

const router: IRouter = Router();

const ADMIN_ROLES = ["Super Admin", "Quality Manager"];

const UPLOAD_DIR = path.resolve(process.cwd(), "uploads");
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

// Use memory storage so we can validate magic bytes BEFORE writing to disk.
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
});

type Detected = { ext: "png" | "jpg" | "webp" | "gif"; mime: string };

function detectImage(buf: Buffer): Detected | null {
  if (buf.length < 12) return null;
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47 &&
    buf[4] === 0x0d && buf[5] === 0x0a && buf[6] === 0x1a && buf[7] === 0x0a
  ) return { ext: "png", mime: "image/png" };
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return { ext: "jpg", mime: "image/jpeg" };
  // GIF87a / GIF89a
  if (buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x38) return { ext: "gif", mime: "image/gif" };
  // WebP: "RIFF"...."WEBP"
  if (
    buf[0] === 0x52 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x46 &&
    buf[8] === 0x57 && buf[9] === 0x45 && buf[10] === 0x42 && buf[11] === 0x50
  ) return { ext: "webp", mime: "image/webp" };
  return null;
}

async function ensureSettings() {
  const [row] = await db.select().from(settingsTable).where(eq(settingsTable.id, 1));
  if (row) return row;
  const [created] = await db.insert(settingsTable).values({ id: 1 }).returning();
  return created;
}

const PUBLIC_BRANDING_FIELDS = [
  "labName", "labNameAr", "logoUrl", "signatureUrl", "stampUrl",
  "directorName", "directorTitle", "qmName", "qmTitle",
  "accreditationText", "certificateFooter",
] as const;

function pickBranding(row: any) {
  const out: Record<string, any> = {};
  for (const k of PUBLIC_BRANDING_FIELDS) out[k] = row?.[k] ?? null;
  return out;
}

const STR = (max: number) => z.string().trim().max(max).nullish();
const URL_FIELD = z
  .string()
  .trim()
  .max(500)
  .regex(/^\/api\/uploads\/[A-Za-z0-9._-]+$/, "Invalid upload URL")
  .nullish();

const BrandingPatch = z.object({
  labName: STR(200),
  labNameAr: STR(200),
  logoUrl: URL_FIELD,
  signatureUrl: URL_FIELD,
  stampUrl: URL_FIELD,
  directorName: STR(200),
  directorTitle: STR(200),
  qmName: STR(200),
  qmTitle: STR(200),
  accreditationText: STR(500),
  certificateFooter: STR(1000),
}).partial().strict();

// Public — used by certificate verify and login pages
router.get("/branding", async (_req: Request, res: Response): Promise<void> => {
  const row = await ensureSettings();
  res.json(pickBranding(row));
});

router.patch(
  "/branding",
  requireRole(...ADMIN_ROLES),
  async (req: Request, res: Response): Promise<void> => {
    const parsed = BrandingPatch.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    await ensureSettings();
    const cleaned: Record<string, any> = {};
    for (const [k, v] of Object.entries(parsed.data)) {
      cleaned[k] = v === "" || v === undefined ? null : v;
    }
    if (!Object.keys(cleaned).length) {
      const row = await ensureSettings();
      res.json(pickBranding(row));
      return;
    }
    const [row] = await db
      .update(settingsTable)
      .set(cleaned)
      .where(eq(settingsTable.id, 1))
      .returning();
    await audit(req, "settings", "branding-update", 1, null, cleaned);
    res.json(pickBranding(row));
  },
);

router.post(
  "/uploads",
  requireRole(...ADMIN_ROLES),
  (req: Request, res: Response, next: NextFunction) => {
    upload.single("file")(req, res, (err: any) => {
      if (err) {
        res.status(400).json({ error: err?.message || "Upload error" });
        return;
      }
      next();
    });
  },
  async (req: Request, res: Response): Promise<void> => {
    const f = (req as any).file as Express.Multer.File | undefined;
    if (!f || !f.buffer) {
      res.status(400).json({ error: "No file uploaded" });
      return;
    }
    const detected = detectImage(f.buffer);
    if (!detected) {
      res.status(400).json({ error: "Only real PNG, JPEG, WebP, or GIF images are allowed" });
      return;
    }
    const id = crypto.randomBytes(12).toString("hex");
    const filename = `${Date.now()}-${id}.${detected.ext}`;
    const target = path.join(UPLOAD_DIR, filename);
    await fs.promises.writeFile(target, f.buffer);
    const url = `/api/uploads/${filename}`;
    res.status(201).json({ url, filename, size: f.size, mimetype: detected.mime });
  },
);

export const uploadDir = UPLOAD_DIR;
export default router;
