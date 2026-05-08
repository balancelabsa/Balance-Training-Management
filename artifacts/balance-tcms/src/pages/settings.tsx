import React, { useEffect, useRef, useState } from "react";
import { PageHeader } from "@/components/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useLanguage, useT } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { Upload, Trash2, Loader2, Building2, MapPin, Briefcase, ChevronRight, ChevronLeft } from "lucide-react";
import { Link } from "wouter";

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
  const t = useT();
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
      toast({ title: t("toast.saved"), description: t("toast.savedDesc") });
    } catch (e: any) {
      toast({ title: t("toast.error"), description: e?.message ?? t("toast.failedSave"), variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader titleKey="nav.settings" />

      <Card>
        <CardHeader>
          <CardTitle>{t("label.language")}</CardTitle>
        </CardHeader>
        <CardContent className="flex gap-2">
          <Button variant={language === "en" ? "default" : "outline"} onClick={() => setLanguage("en")}>English</Button>
          <Button variant={language === "ar" ? "default" : "outline"} onClick={() => setLanguage("ar")}>العربية</Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("nav.group.masterData")}</CardTitle>
          <p className="text-sm text-muted-foreground mt-1">{t("masterData.subtitle")}</p>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-3">
          <MasterDataLink href="/master/departments" icon={Building2} labelKey="nav.masterDepartments" />
          <MasterDataLink href="/master/branches" icon={MapPin} labelKey="nav.masterBranches" />
          <MasterDataLink href="/master/job-titles" icon={Briefcase} labelKey="nav.masterJobTitles" />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("settings.lab.title")}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          {loading ? (
            <div className="text-muted-foreground text-sm">{t("state.loading")}</div>
          ) : (
            <>
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="labName">{t("settings.labName.en")}</Label>
                  <Input id="labName" value={branding.labName ?? ""} onChange={(e) => update("labName", e.target.value)} data-testid="input-lab-name" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="labNameAr">{t("settings.labName.ar")}</Label>
                  <Input id="labNameAr" dir="rtl" value={branding.labNameAr ?? ""} onChange={(e) => update("labNameAr", e.target.value)} data-testid="input-lab-name-ar" />
                </div>
              </div>

              <div className="grid gap-6 md:grid-cols-3">
                <ImageUpload
                  label={t("settings.logo")}
                  hint={t("settings.logoHint")}
                  value={branding.logoUrl}
                  onChange={(v) => update("logoUrl", v)}
                  testId="upload-logo"
                />
                <ImageUpload
                  label={t("settings.signature")}
                  hint={t("settings.signatureHint")}
                  value={branding.signatureUrl}
                  onChange={(v) => update("signatureUrl", v)}
                  testId="upload-signature"
                />
                <ImageUpload
                  label={t("settings.stamp")}
                  hint={t("settings.signatureHint")}
                  value={branding.stampUrl}
                  onChange={(v) => update("stampUrl", v)}
                  testId="upload-stamp"
                />
              </div>

              <div className="grid gap-4 md:grid-cols-2 pt-2 border-t">
                <div className="space-y-1.5">
                  <Label htmlFor="directorName">{t("settings.directorName")}</Label>
                  <Input id="directorName" value={branding.directorName ?? ""} onChange={(e) => update("directorName", e.target.value)} data-testid="input-director-name" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="directorTitle">{t("settings.directorTitle")}</Label>
                  <Input id="directorTitle" value={branding.directorTitle ?? ""} onChange={(e) => update("directorTitle", e.target.value)} data-testid="input-director-title" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="qmName">{t("settings.qmName")}</Label>
                  <Input id="qmName" value={branding.qmName ?? ""} onChange={(e) => update("qmName", e.target.value)} data-testid="input-qm-name" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="qmTitle">{t("settings.qmTitle")}</Label>
                  <Input id="qmTitle" value={branding.qmTitle ?? ""} onChange={(e) => update("qmTitle", e.target.value)} data-testid="input-qm-title" />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="accreditationText">{t("settings.accreditationText")}</Label>
                <Input id="accreditationText" value={branding.accreditationText ?? ""} onChange={(e) => update("accreditationText", e.target.value)} placeholder="Accredited per CBAHI / CAP / ISO 15189" data-testid="input-accreditation" />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="certificateFooter">{t("settings.certificateFooter")}</Label>
                <Textarea id="certificateFooter" rows={2} value={branding.certificateFooter ?? ""} onChange={(e) => update("certificateFooter", e.target.value)} placeholder={t("settings.footerPlaceholder")} data-testid="input-certificate-footer" />
              </div>

              <div className="flex justify-end pt-2">
                <Button onClick={save} disabled={saving} data-testid="button-save-branding">
                  {saving && <Loader2 className="w-4 h-4 me-2 animate-spin" />}
                  {t("action.saveChanges")}
                </Button>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function MasterDataLink({ href, icon: Icon, labelKey }: { href: string; icon: any; labelKey: string }) {
  const t = useT();
  const { language } = useLanguage();
  const Chevron = language === "ar" ? ChevronLeft : ChevronRight;
  return (
    <Link
      href={href}
      className="flex items-center gap-3 p-4 rounded-lg border bg-card hover:bg-accent hover:border-primary/40 transition-colors group"
      data-testid={`link-${href.replace(/\//g, "-")}`}
    >
      <div className="w-10 h-10 rounded-md bg-primary/10 text-primary flex items-center justify-center shrink-0">
        <Icon className="w-5 h-5" />
      </div>
      <div className="flex-1 min-w-0 font-medium">{t(labelKey)}</div>
      <Chevron className="w-4 h-4 text-muted-foreground group-hover:text-foreground" />
    </Link>
  );
}

function ImageUpload({
  label, hint, value, onChange, testId,
}: { label: string; hint?: string; value: string | null; onChange: (v: string | null) => void; testId: string }) {
  const t = useT();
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
      toast({ title: t("toast.uploadFailed"), description: e?.message ?? "", variant: "destructive" });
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
            {uploading ? <Loader2 className="w-3.5 h-3.5 me-1.5 animate-spin" /> : <Upload className="w-3.5 h-3.5 me-1.5" />}
            {value ? t("action.replace") : t("action.upload")}
          </Button>
          {value && (
            <Button type="button" variant="ghost" size="sm" onClick={() => onChange(null)} disabled={uploading}>
              <Trash2 className="w-3.5 h-3.5 me-1.5" /> {t("action.remove")}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
