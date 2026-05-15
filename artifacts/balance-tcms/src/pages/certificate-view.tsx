import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useParams, Link } from "wouter";
import { useGetCertificate, getGetCertificateQueryKey } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Printer, ArrowLeft, Loader2, Eye, Download, X } from "lucide-react";
import QRCode from "qrcode";
import jsPDF from "jspdf";
import html2canvas from "html2canvas";
import { useLanguage } from "@/lib/i18n";
import { useToast } from "@/hooks/use-toast";

/**
 * Wait for every <img> inside `node` to finish loading (or error). html2canvas
 * captures whatever the DOM looks like *now*, so any image still streaming will
 * render as a blank box in the PDF.
 */
async function waitForImages(node: HTMLElement): Promise<void> {
  const imgs = Array.from(node.querySelectorAll("img"));
  await Promise.all(
    imgs.map(
      (img) =>
        new Promise<void>((resolve) => {
          if (img.complete && img.naturalWidth > 0) return resolve();
          img.addEventListener("load", () => resolve(), { once: true });
          img.addEventListener("error", () => resolve(), { once: true });
        }),
    ),
  );
}

type Branding = {
  labName: string | null;
  labNameAr: string | null;
  logoUrl: string | null;
  signatureUrl: string | null;
  stampUrl: string | null;
  directorName: string | null;
  directorTitle: string | null;
  qmName: string | null;
  qmTitle: string | null;
  accreditationText: string | null;
  certificateFooter: string | null;
};

// A4 landscape at 96 DPI = 1123 x 794 px. Render at this size; PDF export uses scale 2.
const PAGE_W = 1123;
const PAGE_H = 794;
const SAFE = 36; // safe-area inset in px (≥30 as required)

export default function CertificateView() {
  const { id } = useParams<{ id: string }>();
  const { language } = useLanguage();
  const certId = Number(id);
  const { data: cert, isLoading } = useGetCertificate(certId, {
    query: { enabled: !Number.isNaN(certId), queryKey: getGetCertificateQueryKey(certId) },
  });
  const [branding, setBranding] = useState<Branding | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const [previewOpen, setPreviewOpen] = useState(false);
  const [generating, setGenerating] = useState(false);

  const captureRef = useRef<HTMLDivElement>(null);
  const previewCaptureRef = useRef<HTMLDivElement>(null);
  const { toast } = useToast();

  useEffect(() => {
    void fetch("/api/branding", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : null))
      .then((b) => b && setBranding(b));
  }, []);

  useEffect(() => {
    if (!cert?.qrToken) return;
    const verifyUrl = `${window.location.origin}/verify/${cert.qrToken}`;
    void QRCode.toDataURL(verifyUrl, { width: 220, margin: 1 }).then(setQrDataUrl);
  }, [cert?.qrToken]);

  const downloadPdf = async (sourceNode: HTMLDivElement | null) => {
    if (!sourceNode || !cert) return;
    setGenerating(true);

    // Render into a fresh, off-screen, UNSCALED clone so html2canvas captures
    // the certificate at its natural 1123×794 size — never inheriting the
    // ScaledStage transform (which can clip text). The clone lives in a
    // fixed-position container far off-screen so it isn't visible.
    const stage = document.createElement("div");
    stage.style.cssText = [
      "position:fixed",
      "top:0",
      "left:-99999px",
      `width:${PAGE_W}px`,
      `height:${PAGE_H}px`,
      "background:#fffdf6",
      "pointer-events:none",
      "z-index:-1",
    ].join(";");
    const clone = sourceNode.cloneNode(true) as HTMLDivElement;
    // Strip any inherited transforms on the clone itself.
    clone.style.transform = "none";
    clone.style.width = `${PAGE_W}px`;
    clone.style.height = `${PAGE_H}px`;
    stage.appendChild(clone);
    document.body.appendChild(stage);

    try {
      // 1. Wait for ALL embedded webfonts (Noto Sans Arabic, Cairo, Inter, …)
      //    so Arabic glyphs are shaped before rasterization. Without this the
      //    canvas often falls back to a non-Arabic font and text disappears.
      if (document.fonts && typeof document.fonts.ready?.then === "function") {
        await document.fonts.ready;
      }
      // 2. Wait for logo / signature / stamp / QR images to load.
      await waitForImages(clone);
      // 3. Small tick to let layout settle after font swap.
      await new Promise((r) => setTimeout(r, 50));

      const canvas = await html2canvas(clone, {
        scale: 2,
        useCORS: true,
        allowTaint: false,
        backgroundColor: "#fffdf6",
        width: PAGE_W,
        height: PAGE_H,
        windowWidth: PAGE_W,
        windowHeight: PAGE_H,
        logging: false,
        imageTimeout: 15000,
      });

      if (canvas.width < PAGE_W || canvas.height < PAGE_H) {
        throw new Error("Capture failed: incomplete certificate render");
      }

      // PNG keeps Arabic strokes crisp; JPEG can blur diacritics.
      const imgData = canvas.toDataURL("image/png");

      const pdf = new jsPDF({
        orientation: "landscape",
        unit: "mm",
        format: "a4",
        compress: true,
      });
      // A4 landscape = 297 × 210 mm. Source aspect (1123:794) ≈ 297:210, so
      // filling the whole page preserves the layout exactly with no cropping.
      pdf.addImage(imgData, "PNG", 0, 0, 297, 210, undefined, "FAST");

      // Defensive single-page guarantee.
      while (pdf.getNumberOfPages() > 1) pdf.deletePage(pdf.getNumberOfPages());

      const blob = pdf.output("blob");
      // Sanity check: a valid certificate PNG-backed PDF is ≥50KB. Anything
      // smaller almost always means fonts/images didn't load in time.
      if (!blob || blob.size < 50_000) {
        throw new Error("Generated PDF looks empty");
      }

      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${cert.certificateNumber || "certificate"}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err: any) {
      toast({
        title: language === "ar" ? "تعذّر إنشاء PDF" : "PDF generation failed",
        description: err?.message || (language === "ar" ? "أعد المحاولة" : "Please try again"),
        variant: "destructive",
      });
    } finally {
      stage.remove();
      setGenerating(false);
    }
  };

  if (isLoading || !cert) {
    return (
      <div className="flex items-center justify-center min-h-[40vh]">
        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const issued = new Date(cert.issuedAt);
  const expires = cert.expiresAt ? new Date(cert.expiresAt) : null;
  const fmt = (d: Date) =>
    d.toLocaleDateString(language === "ar" ? "ar-SA" : "en-GB", { year: "numeric", month: "long", day: "numeric" });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2 no-print flex-wrap">
        <Button variant="ghost" size="sm" asChild>
          <Link href="/certificates">
            <ArrowLeft className="w-4 h-4 mr-1.5 rtl:ml-1.5 rtl:mr-0" />
            {language === "ar" ? "رجوع" : "Back"}
          </Link>
        </Button>
        <div className="flex items-center gap-2 flex-wrap">
          <Button variant="outline" onClick={() => setPreviewOpen(true)} data-testid="button-preview">
            <Eye className="w-4 h-4 mr-2 rtl:ml-2 rtl:mr-0" />
            {language === "ar" ? "معاينة الشهادة" : "Preview Certificate"}
          </Button>
          <Button variant="outline" onClick={() => window.print()} data-testid="button-print">
            <Printer className="w-4 h-4 mr-2 rtl:ml-2 rtl:mr-0" />
            {language === "ar" ? "طباعة" : "Print"}
          </Button>
          <Button onClick={() => void downloadPdf(captureRef.current)} disabled={generating} data-testid="button-download-pdf">
            <Download className="w-4 h-4 mr-2 rtl:ml-2 rtl:mr-0" />
            {generating
              ? language === "ar" ? "جارٍ التحضير…" : "Preparing…"
              : language === "ar" ? "تحميل PDF" : "Download PDF"}
          </Button>
        </div>
      </div>

      {/* Scaled wrapper so the fixed-size 1123x794 sheet fits any container. */}
      <ScaledStage>
        <div ref={captureRef} className="cert-sheet" data-testid="certificate-paper">
          <CertificateBody
            cert={cert}
            branding={branding}
            qrDataUrl={qrDataUrl}
            fmt={fmt}
            expires={expires}
            issued={issued}
          />
        </div>
      </ScaledStage>

      <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
        <DialogContent className="max-w-[1180px] p-4 sm:p-6">
          <DialogHeader>
            <DialogTitle>{language === "ar" ? "معاينة الشهادة" : "Certificate Preview"}</DialogTitle>
          </DialogHeader>
          <ScaledStage>
            <div ref={previewCaptureRef} className="cert-sheet">
              <CertificateBody
                cert={cert}
                branding={branding}
                qrDataUrl={qrDataUrl}
                fmt={fmt}
                expires={expires}
                issued={issued}
              />
            </div>
          </ScaledStage>
          <div className="flex items-center justify-end gap-2 pt-2 flex-wrap">
            <Button variant="ghost" onClick={() => setPreviewOpen(false)} data-testid="button-preview-close">
              <X className="w-4 h-4 mr-2 rtl:ml-2 rtl:mr-0" />
              {language === "ar" ? "إغلاق" : "Close"}
            </Button>
            <Button variant="outline" onClick={() => window.print()} data-testid="button-preview-print">
              <Printer className="w-4 h-4 mr-2 rtl:ml-2 rtl:mr-0" />
              {language === "ar" ? "طباعة" : "Print"}
            </Button>
            <Button
              onClick={() => void downloadPdf(previewCaptureRef.current ?? captureRef.current)}
              disabled={generating}
              data-testid="button-preview-download"
            >
              <Download className="w-4 h-4 mr-2 rtl:ml-2 rtl:mr-0" />
              {generating
                ? language === "ar" ? "جارٍ التحضير…" : "Preparing…"
                : language === "ar" ? "تحميل PDF" : "Download PDF"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <style>{`
        .cert-stage {
          width: 100%;
          display: flex;
          justify-content: center;
        }
        .cert-stage-inner {
          /* width set inline based on scale */
          position: relative;
        }
        .cert-sheet {
          width: ${PAGE_W}px;
          height: ${PAGE_H}px;
          background: #fffdf6;
          color: #1a1a1a;
          position: relative;
          overflow: hidden;
          box-shadow: 0 25px 50px -12px rgba(0,0,0,.25);
          /* Embedded webfonts that fully support Arabic shaping & ligatures.
             Loaded from Google Fonts in index.html and awaited via document.fonts.ready
             before PDF capture so html2canvas rasterizes the same glyphs as preview. */
          font-family: "Noto Sans Arabic", "Cairo", "Inter", "Segoe UI", system-ui, -apple-system, Arial, sans-serif;
          -webkit-font-smoothing: antialiased;
          text-rendering: optimizeLegibility;
        }
        .cert-border-outer { position: absolute; inset: 18px; border: 3px double #b8860b; pointer-events: none; }
        .cert-border-inner { position: absolute; inset: 30px; border: 1px solid #b8860b; pointer-events: none; }
        .cert-corner { position: absolute; width: 60px; height: 60px; border: 2px solid #b8860b; pointer-events: none; }
        .cert-content {
          position: absolute;
          inset: ${SAFE}px;
          z-index: 2;
          display: flex;
          flex-direction: column;
          overflow: hidden;
        }
        .cert-watermark { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; opacity: .04; pointer-events: none; z-index: 1; }
        .cert-watermark img { max-width: 60%; max-height: 60%; }
        @media print {
          @page { size: A4 landscape; margin: 0; }
          html, body { background: white !important; margin: 0 !important; padding: 0 !important; }
          body * { visibility: hidden; }
          .cert-sheet, .cert-sheet * { visibility: visible; }
          .cert-stage, .cert-stage-inner { transform: none !important; width: auto !important; height: auto !important; }
          .cert-sheet {
            position: fixed !important; top: 0 !important; left: 0 !important;
            width: 297mm !important; height: 210mm !important;
            box-shadow: none !important; page-break-after: avoid; page-break-inside: avoid;
          }
          .no-print { display: none !important; }
        }
      `}</style>
    </div>
  );
}

/** Wraps the fixed 1123x794 sheet and uniformly scales it to fit the available width. */
function ScaledStage({ children }: { children: React.ReactNode }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  useLayoutEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      const w = el.clientWidth;
      const s = Math.min(1, w / PAGE_W);
      setScale(s);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <div ref={wrapRef} className="cert-stage">
      <div
        ref={innerRef}
        className="cert-stage-inner"
        style={{ width: PAGE_W * scale, height: PAGE_H * scale }}
      >
        <div style={{ transform: `scale(${scale})`, transformOrigin: "top left", width: PAGE_W, height: PAGE_H }}>
          {children}
        </div>
      </div>
    </div>
  );
}

/** Auto-fit hook: shrinks an element's font-size until it fits its parent in both axes. */
function useAutoFit(maxFontPx: number, minFontPx = 10, deps: any[] = []) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    let size = maxFontPx;
    el.style.fontSize = `${size}px`;
    el.style.whiteSpace = "normal";
    el.style.wordBreak = "break-word";
    const parent = el.parentElement;
    if (!parent) return;
    while (
      size > minFontPx &&
      (el.scrollWidth > parent.clientWidth || el.scrollHeight > parent.clientHeight + 1)
    ) {
      size -= 1;
      el.style.fontSize = `${size}px`;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return ref;
}

function FitText({
  text, max, min = 10, weight = 400, dir, style,
}: {
  text: string; max: number; min?: number; weight?: number; dir?: "ltr" | "rtl"; style?: React.CSSProperties;
}) {
  const ref = useAutoFit(max, min, [text, max]);
  return (
    <div
      // outer is a clipped box; inner shrinks
      style={{ width: "100%", overflow: "hidden", ...style }}
    >
      <div
        ref={ref}
        dir={dir}
        style={{
          fontWeight: weight,
          lineHeight: 1.15,
          textAlign: dir === "rtl" ? "center" : "center",
        }}
      >
        {text}
      </div>
    </div>
  );
}

function CertificateBody({
  cert, branding, qrDataUrl, fmt, expires, issued,
}: {
  cert: any; branding: Branding | null; qrDataUrl: string; fmt: (d: Date) => string;
  expires: Date | null; issued: Date;
}) {
  const labName = branding?.labName || "Balance Medical Laboratories";
  const labNameAr = branding?.labNameAr || "مختبرات بالانس الطبية";

  return (
    <>
      <div className="cert-border-outer" />
      <div className="cert-border-inner" />
      <div className="cert-corner" style={{ top: 18, left: 18, borderRight: 0, borderBottom: 0 }} />
      <div className="cert-corner" style={{ top: 18, right: 18, borderLeft: 0, borderBottom: 0 }} />
      <div className="cert-corner" style={{ bottom: 18, left: 18, borderRight: 0, borderTop: 0 }} />
      <div className="cert-corner" style={{ bottom: 18, right: 18, borderLeft: 0, borderTop: 0 }} />

      {branding?.logoUrl && (
        <div className="cert-watermark"><img src={branding.logoUrl} alt="" crossOrigin="anonymous" /></div>
      )}

      <div className="cert-content">
        {/* Header (fixed height so layout never shifts) */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr auto 1fr", gap: 18, alignItems: "center", height: 78 }}>
          <div style={{ overflow: "hidden", textAlign: "left" }}>
            <div style={{ fontSize: 10, letterSpacing: 2, color: "#8b6914", fontWeight: 600 }}>CERTIFICATE NO.</div>
            <div style={{ height: 22, overflow: "hidden", marginTop: 2 }}>
              <FitText
                text={cert.certificateNumber || "—"}
                max={14}
                min={9}
                weight={600}
                dir="ltr"
                style={{ fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace", textAlign: "left" }}
              />
            </div>
          </div>
          <div style={{ display: "flex", justifyContent: "center" }}>
            {branding?.logoUrl && (
              <img
                src={branding.logoUrl}
                alt="logo"
                crossOrigin="anonymous"
                style={{ maxHeight: 78, maxWidth: 160, objectFit: "contain" }}
                data-testid="img-logo"
              />
            )}
          </div>
          <div style={{ overflow: "hidden", textAlign: "right" }} dir="rtl">
            <div style={{ fontSize: 10, letterSpacing: 2, color: "#8b6914", fontWeight: 600 }}>رقم الشهادة</div>
            <div style={{ height: 22, overflow: "hidden", marginTop: 2 }}>
              <FitText
                text={cert.certificateNumber || "—"}
                max={14}
                min={9}
                weight={600}
                dir="ltr"
                style={{ fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace", textAlign: "right" }}
              />
            </div>
          </div>
        </div>

        {/* Lab name */}
        <div style={{ textAlign: "center", marginTop: 8, height: 56 }}>
          <div style={{ height: 26, overflow: "hidden" }}>
            <FitText text={labName} max={20} min={12} weight={700} style={{ color: "#0f172a" }} />
          </div>
          <div style={{ height: 24, overflow: "hidden", marginTop: 2 }}>
            <FitText text={labNameAr} max={18} min={11} weight={700} dir="rtl" style={{ color: "#0f172a" }} />
          </div>
        </div>

        {/* Title */}
        <div style={{ textAlign: "center", marginTop: 10 }}>
          <div style={{ fontSize: 38, fontWeight: 700, letterSpacing: 4, color: "#b8860b", fontFamily: "Georgia, serif" }}>
            CERTIFICATE OF COMPLETION
          </div>
          <div dir="rtl" style={{ fontSize: 24, fontWeight: 700, color: "#b8860b", marginTop: 4 }}>
            شهادة إتمام تدريب
          </div>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 12, marginTop: 8 }}>
            <span style={{ flex: "0 0 110px", height: 1, background: "#b8860b" }} />
            <span style={{ color: "#b8860b", fontSize: 14 }}>★</span>
            <span style={{ flex: "0 0 110px", height: 1, background: "#b8860b" }} />
          </div>
        </div>

        {/* Recipient */}
        <div style={{ textAlign: "center", marginTop: 14 }}>
          <div style={{ fontSize: 12, color: "#475569", letterSpacing: 1 }}>
            This is to certify that&nbsp;·&nbsp;<span dir="rtl">تشهد إدارة المختبر بأن</span>
          </div>
          <div style={{ height: 50, marginTop: 6, padding: "0 60px" }}>
            <FitText text={cert.employeeName || ""} max={36} min={16} weight={700} style={{ color: "#0f172a", fontFamily: "Georgia, serif" }} />
          </div>
          {cert.employeeNameAr && (
            <div style={{ height: 32, padding: "0 60px" }}>
              <FitText text={cert.employeeNameAr} max={24} min={12} weight={700} dir="rtl" style={{ color: "#0f172a" }} />
            </div>
          )}
        </div>

        {/* Body */}
        <div style={{ textAlign: "center", marginTop: 8, fontSize: 13, lineHeight: 1.6, padding: "0 80px", color: "#334155" }}>
          has successfully completed the training program
          <div style={{ height: 30, marginTop: 4 }}>
            <FitText text={`“${cert.planName || ""}”`} max={20} min={12} weight={700} style={{ color: "#0f172a" }} />
          </div>
          {cert.planNameAr && (
            <div style={{ height: 26 }}>
              <FitText text={`«${cert.planNameAr}»`} max={17} min={11} weight={600} dir="rtl" style={{ color: "#0f172a" }} />
            </div>
          )}
          {cert.departmentName && (
            <div style={{ height: 18, marginTop: 2, fontSize: 12, color: "#64748b" }}>
              <FitText
                text={`Department · القسم: ${cert.departmentName}${cert.departmentNameAr ? " / " + cert.departmentNameAr : ""}`}
                max={12} min={9} weight={600}
              />
            </div>
          )}
        </div>

        {/* Spacer */}
        <div style={{ flex: 1, minHeight: 0 }} />

        {/* Signatures row — fixed height so it can't be pushed off the page */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 24, alignItems: "end", height: 110 }}>
          <div style={{ textAlign: "center" }}>
            <div style={{ height: 56, display: "flex", alignItems: "flex-end", justifyContent: "center" }}>
              {branding?.signatureUrl && (
                <img src={branding.signatureUrl} alt="Signature" crossOrigin="anonymous"
                  style={{ maxHeight: 54, maxWidth: 170, objectFit: "contain" }} data-testid="img-signature" />
              )}
            </div>
            <div style={{ borderTop: "1px solid #475569", marginTop: 4, paddingTop: 4 }}>
              <div style={{ height: 18, overflow: "hidden" }}>
                <FitText text={branding?.directorName || cert.approvedBy || "—"} max={13} min={9} weight={700} />
              </div>
              <div style={{ fontSize: 10, color: "#64748b" }}>{branding?.directorTitle || "Lab Director"}</div>
            </div>
          </div>

          <div style={{ textAlign: "center" }}>
            <div style={{ height: 70, display: "flex", alignItems: "flex-end", justifyContent: "center", gap: 8 }}>
              {qrDataUrl && <img src={qrDataUrl} alt="QR" style={{ width: 64, height: 64 }} data-testid="img-qr" />}
              {branding?.stampUrl && (
                <img src={branding.stampUrl} alt="Stamp" crossOrigin="anonymous"
                  style={{ maxHeight: 70, maxWidth: 100, objectFit: "contain", opacity: 0.92 }} data-testid="img-stamp" />
              )}
            </div>
            <div style={{ marginTop: 4, fontSize: 10, color: "#64748b" }}>Scan to verify · امسح للتحقق</div>
          </div>

          <div style={{ textAlign: "center" }}>
            <div style={{ height: 56 }} />
            <div style={{ borderTop: "1px solid #475569", marginTop: 4, paddingTop: 4 }}>
              <div style={{ height: 18, overflow: "hidden" }}>
                <FitText text={branding?.qmName || cert.trainerName || "—"} max={13} min={9} weight={700} />
              </div>
              <div style={{ fontSize: 10, color: "#64748b" }}>{branding?.qmTitle || "Quality Manager"}</div>
            </div>
          </div>
        </div>

        {/* Dates */}
        <div style={{ display: "flex", justifyContent: "space-between", marginTop: 10, fontSize: 11, color: "#475569", borderTop: "1px solid #e2e8f0", paddingTop: 6, gap: 8 }}>
          <div style={{ flex: "0 0 30%", overflow: "hidden", whiteSpace: "nowrap", textOverflow: "ellipsis" }}>
            Issued: <strong>{fmt(issued)}</strong>
          </div>
          {branding?.accreditationText ? (
            <div style={{ flex: "1 1 40%", overflow: "hidden", textAlign: "center", color: "#8b6914", fontWeight: 600, whiteSpace: "nowrap", textOverflow: "ellipsis" }}>
              {branding.accreditationText}
            </div>
          ) : <div style={{ flex: "1 1 40%" }} />}
          <div style={{ flex: "0 0 30%", overflow: "hidden", whiteSpace: "nowrap", textOverflow: "ellipsis", textAlign: "right" }}>
            {expires ? <>Valid until: <strong>{fmt(expires)}</strong></> : "No expiry"}
          </div>
        </div>

        {branding?.certificateFooter && (
          <div style={{ height: 16, overflow: "hidden", textAlign: "center", marginTop: 4, fontSize: 10, color: "#64748b", fontStyle: "italic" }}>
            {branding.certificateFooter}
          </div>
        )}
      </div>
    </>
  );
}
