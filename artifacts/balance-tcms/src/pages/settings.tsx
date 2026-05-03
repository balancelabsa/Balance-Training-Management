import React, { useEffect, useRef, useState } from "react";
import { PageHeader } from "@/components/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useLanguage } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { Upload, Trash2, Loader2 } from "lucide-react";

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

const BLANK: Branding = {
  labName: "",
  labNameAr: "",
  logoUrl: null,
  signatureUrl: null,
  stampUrl: null,
  directorName: "",
  directorTitle: "",
  qmName: "",
  qmTitle: "",
  accreditationText: "",
  certificateFooter: "",
};

export default function Settings() {
  const { language, setLanguage } = useLanguage();
  const { toast } = useToast();
  const [branding, setBranding] = useState<Branding>(BLANK);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    void (async () => {
      try {
        const res = await fetch("/api/branding", { credentials: "include" });
        if (res.ok) {
          const data = (await res.json()) as Branding;
          setBranding({ ...BLANK, ...data });
        }
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const update = <K extends keyof Branding>(k: K, v: Branding[K]) =>
    setBranding((s) => ({ ...s, [k]: v }));

  const save = async () => {
    setSaving(true);
    try {
      const res = await fetch("/api/branding", {
        method: "PATCH",
        credentials: "include",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(branding),
      });
      if (!res.ok) throw new Error(await res.text());
      const data = (await res.json()) as Branding;
      setBranding({ ...BLANK, ...data });
      toast({ title: language === "ar" ? "تم الحفظ" : "Saved", description: language === "ar" ? "تم تحديث الإعدادات." : "Settings updated." });
    } catch (e: any) {
      toast({ title: "Error", description: e?.message ?? "Failed to save", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader titleKey="nav.settings" />

      <Card>
        <CardHeader>
          <CardTitle>{language === "ar" ? "اللغة" : "Language"}</CardTitle>
        </CardHeader>
        <CardContent className="flex gap-2">
          <Button variant={language === "en" ? "default" : "outline"} onClick={() => setLanguage("en")}>English</Button>
          <Button variant={language === "ar" ? "default" : "outline"} onClick={() => setLanguage("ar")}>العربية</Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{language === "ar" ? "هوية المختبر والشهادات" : "Lab Identity & Certificate Branding"}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          {loading ? (
            <div className="text-muted-foreground text-sm">Loading...</div>
          ) : (
            <>
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="labName">{language === "ar" ? "اسم المختبر (إنجليزي)" : "Lab Name (English)"}</Label>
                  <Input id="labName" value={branding.labName ?? ""} onChange={(e) => update("labName", e.target.value)} data-testid="input-lab-name" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="labNameAr">{language === "ar" ? "اسم المختبر (عربي)" : "Lab Name (Arabic)"}</Label>
                  <Input id="labNameAr" dir="rtl" value={branding.labNameAr ?? ""} onChange={(e) => update("labNameAr", e.target.value)} data-testid="input-lab-name-ar" />
                </div>
              </div>

              <div className="grid gap-6 md:grid-cols-3">
                <ImageUpload
                  label={language === "ar" ? "شعار الشركة" : "Company Logo"}
                  hint={language === "ar" ? "يظهر أعلى الشهادة وفي الواجهة" : "Shown on certificates & header"}
                  value={branding.logoUrl}
                  onChange={(v) => update("logoUrl", v)}
                  testId="upload-logo"
                />
                <ImageUpload
                  label={language === "ar" ? "التوقيع" : "Authorized Signature"}
                  hint={language === "ar" ? "صورة شفافة PNG مفضّلة" : "PNG with transparent background preferred"}
                  value={branding.signatureUrl}
                  onChange={(v) => update("signatureUrl", v)}
                  testId="upload-signature"
                />
                <ImageUpload
                  label={language === "ar" ? "الختم الرسمي" : "Official Stamp"}
                  hint={language === "ar" ? "صورة شفافة PNG مفضّلة" : "PNG with transparent background preferred"}
                  value={branding.stampUrl}
                  onChange={(v) => update("stampUrl", v)}
                  testId="upload-stamp"
                />
              </div>

              <div className="grid gap-4 md:grid-cols-2 pt-2 border-t">
                <div className="space-y-1.5">
                  <Label htmlFor="directorName">{language === "ar" ? "اسم المدير" : "Director Name"}</Label>
                  <Input id="directorName" value={branding.directorName ?? ""} onChange={(e) => update("directorName", e.target.value)} placeholder="Dr. ..." data-testid="input-director-name" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="directorTitle">{language === "ar" ? "المسمى الوظيفي للمدير" : "Director Title"}</Label>
                  <Input id="directorTitle" value={branding.directorTitle ?? ""} onChange={(e) => update("directorTitle", e.target.value)} placeholder="Lab Director" data-testid="input-director-title" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="qmName">{language === "ar" ? "اسم مدير الجودة" : "Quality Manager Name"}</Label>
                  <Input id="qmName" value={branding.qmName ?? ""} onChange={(e) => update("qmName", e.target.value)} data-testid="input-qm-name" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="qmTitle">{language === "ar" ? "المسمى الوظيفي لمدير الجودة" : "Quality Manager Title"}</Label>
                  <Input id="qmTitle" value={branding.qmTitle ?? ""} onChange={(e) => update("qmTitle", e.target.value)} placeholder="Quality Manager" data-testid="input-qm-title" />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="accreditationText">{language === "ar" ? "نص الاعتماد (يظهر أسفل الشهادة)" : "Accreditation Text (shown on certificate)"}</Label>
                <Input id="accreditationText" value={branding.accreditationText ?? ""} onChange={(e) => update("accreditationText", e.target.value)} placeholder="Accredited per CBAHI / CAP / ISO 15189" data-testid="input-accreditation" />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="certificateFooter">{language === "ar" ? "تذييل الشهادة" : "Certificate Footer"}</Label>
                <Textarea id="certificateFooter" rows={2} value={branding.certificateFooter ?? ""} onChange={(e) => update("certificateFooter", e.target.value)} placeholder={language === "ar" ? "يمكن التحقق من صحة هذه الشهادة عبر..." : "This certificate can be verified at..."} data-testid="input-certificate-footer" />
              </div>

              <div className="flex justify-end pt-2">
                <Button onClick={save} disabled={saving} data-testid="button-save-branding">
                  {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                  {language === "ar" ? "حفظ التغييرات" : "Save Changes"}
                </Button>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function ImageUpload({
  label, hint, value, onChange, testId,
}: { label: string; hint?: string; value: string | null; onChange: (v: string | null) => void; testId: string }) {
  const ref = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const { toast } = useToast();

  const onFile = async (file: File) => {
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/uploads", { method: "POST", credentials: "include", body: fd });
      if (!res.ok) throw new Error(await res.text());
      const data = (await res.json()) as { url: string };
      onChange(data.url);
    } catch (e: any) {
      toast({ title: "Upload failed", description: e?.message ?? "", variant: "destructive" });
    } finally {
      setUploading(false);
      if (ref.current) ref.current.value = "";
    }
  };

  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      <div className="border-2 border-dashed rounded-lg p-3 flex flex-col items-center justify-center gap-2 min-h-[160px] bg-muted/20">
        {value ? (
          <img src={value} alt={label} className="max-h-28 max-w-full object-contain" />
        ) : (
          <div className="text-xs text-muted-foreground text-center">{hint}</div>
        )}
        <input
          ref={ref}
          type="file"
          accept="image/*"
          className="hidden"
          data-testid={testId}
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void onFile(f);
          }}
        />
        <div className="flex gap-2 mt-1">
          <Button type="button" variant="outline" size="sm" onClick={() => ref.current?.click()} disabled={uploading}>
            {uploading ? <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" /> : <Upload className="w-3.5 h-3.5 mr-1.5" />}
            {value ? "Replace" : "Upload"}
          </Button>
          {value && (
            <Button type="button" variant="ghost" size="sm" onClick={() => onChange(null)} disabled={uploading}>
              <Trash2 className="w-3.5 h-3.5 mr-1.5" /> Remove
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
