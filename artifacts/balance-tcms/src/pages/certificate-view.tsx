import React, { useEffect, useState } from "react";
import { useParams, Link } from "wouter";
import { useGetCertificate, getGetCertificateQueryKey } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Printer, ArrowLeft, Loader2 } from "lucide-react";
import QRCode from "qrcode";
import { useLanguage } from "@/lib/i18n";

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

export default function CertificateView() {
  const { id } = useParams<{ id: string }>();
  const { language } = useLanguage();
  const certId = Number(id);
  const { data: cert, isLoading } = useGetCertificate(certId, {
    query: { enabled: !Number.isNaN(certId), queryKey: getGetCertificateQueryKey(certId) },
  });
  const [branding, setBranding] = useState<Branding | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string>("");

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

  if (isLoading || !cert) {
    return (
      <div className="flex items-center justify-center min-h-[40vh]">
        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const issued = new Date(cert.issuedAt);
  const expires = cert.expiresAt ? new Date(cert.expiresAt) : null;
  const fmt = (d: Date) => d.toLocaleDateString(language === "ar" ? "ar-SA" : "en-GB", { year: "numeric", month: "long", day: "numeric" });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between no-print">
        <Button variant="ghost" size="sm" asChild>
          <Link href="/certificates"><ArrowLeft className="w-4 h-4 mr-1.5" /> {language === "ar" ? "رجوع" : "Back"}</Link>
        </Button>
        <Button onClick={() => window.print()} data-testid="button-print">
          <Printer className="w-4 h-4 mr-2" /> {language === "ar" ? "طباعة" : "Print Certificate"}
        </Button>
      </div>

      <div className="print-area mx-auto" data-testid="certificate-paper">
        <CertificateBody cert={cert} branding={branding} qrDataUrl={qrDataUrl} fmt={fmt} expires={expires} issued={issued} />
      </div>

      <style>{`
        .print-area {
          width: 100%;
          max-width: 1100px;
          aspect-ratio: 1.414 / 1;
          background: #fffdf6;
          color: #1a1a1a;
          position: relative;
          box-shadow: 0 25px 50px -12px rgba(0,0,0,.25);
          overflow: hidden;
        }
        .cert-border-outer {
          position: absolute; inset: 18px;
          border: 3px double #b8860b;
          pointer-events: none;
        }
        .cert-border-inner {
          position: absolute; inset: 30px;
          border: 1px solid #b8860b;
          pointer-events: none;
        }
        .cert-corner {
          position: absolute; width: 60px; height: 60px;
          border: 2px solid #b8860b;
          pointer-events: none;
        }
        .cert-content {
          position: relative; z-index: 2;
          padding: 56px 72px 48px;
          height: 100%;
          display: flex; flex-direction: column;
        }
        .cert-watermark {
          position: absolute; inset: 0; display: flex;
          align-items: center; justify-content: center;
          opacity: .04; pointer-events: none; z-index: 1;
        }
        .cert-watermark img { max-width: 60%; max-height: 60%; }
        @media print {
          @page { size: A4 landscape; margin: 0; }
          html, body { background: white !important; }
          body * { visibility: hidden; }
          .print-area, .print-area * { visibility: visible; }
          .print-area { position: absolute; top: 0; left: 0; box-shadow: none !important; max-width: none; width: 297mm; height: 210mm; aspect-ratio: auto; }
          .no-print { display: none !important; }
        }
      `}</style>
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
        <div className="cert-watermark"><img src={branding.logoUrl} alt="" /></div>
      )}

      <div className="cert-content">
        {/* Header */}
        <div className="flex items-start justify-between gap-6">
          <div className="flex-1 text-left">
            <div style={{ fontSize: 11, letterSpacing: 2, color: "#8b6914", fontWeight: 600 }}>
              CERTIFICATE NO.
            </div>
            <div style={{ fontFamily: "monospace", fontSize: 13, marginTop: 2 }} data-testid="text-cert-number">
              {cert.certificateNumber}
            </div>
          </div>
          {branding?.logoUrl && (
            <img src={branding.logoUrl} alt="logo" style={{ maxHeight: 90, maxWidth: 160, objectFit: "contain" }} data-testid="img-logo" />
          )}
          <div className="flex-1 text-right" dir="rtl">
            <div style={{ fontSize: 11, letterSpacing: 2, color: "#8b6914", fontWeight: 600 }}>
              رقم الشهادة
            </div>
            <div style={{ fontFamily: "monospace", fontSize: 13, marginTop: 2 }}>
              {cert.certificateNumber}
            </div>
          </div>
        </div>

        <div style={{ textAlign: "center", marginTop: 18 }}>
          <div style={{ fontSize: 22, fontWeight: 700, color: "#0f172a" }}>{labName}</div>
          <div dir="rtl" style={{ fontSize: 18, fontWeight: 700, color: "#0f172a", marginTop: 2 }}>{labNameAr}</div>
        </div>

        {/* Title */}
        <div style={{ textAlign: "center", marginTop: 22 }}>
          <div style={{ fontSize: 44, fontWeight: 700, letterSpacing: 4, color: "#b8860b", fontFamily: "Georgia, serif" }}>
            CERTIFICATE OF COMPLETION
          </div>
          <div dir="rtl" style={{ fontSize: 28, fontWeight: 700, color: "#b8860b", marginTop: 4, fontFamily: "Georgia, serif" }}>
            شهادة إتمام تدريب
          </div>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 12, marginTop: 10 }}>
            <span style={{ flex: "0 0 120px", height: 1, background: "#b8860b" }} />
            <span style={{ color: "#b8860b", fontSize: 14 }}>★</span>
            <span style={{ flex: "0 0 120px", height: 1, background: "#b8860b" }} />
          </div>
        </div>

        {/* Recipient */}
        <div style={{ textAlign: "center", marginTop: 20 }}>
          <div style={{ fontSize: 13, color: "#475569", letterSpacing: 1 }}>This is to certify that / تشهد إدارة المختبر بأن</div>
          <div style={{ fontSize: 38, fontWeight: 700, marginTop: 8, color: "#0f172a", fontFamily: "Georgia, serif" }} data-testid="text-employee-name">
            {cert.employeeName}
          </div>
          {cert.employeeNameAr && (
            <div dir="rtl" style={{ fontSize: 24, fontWeight: 600, marginTop: 2, color: "#0f172a", fontFamily: "Georgia, serif" }}>
              {cert.employeeNameAr}
            </div>
          )}
        </div>

        {/* Body */}
        <div style={{ textAlign: "center", marginTop: 16, fontSize: 14, lineHeight: 1.7, maxWidth: 720, marginLeft: "auto", marginRight: "auto", color: "#334155" }}>
          has successfully completed the training program
          <div style={{ fontSize: 22, fontWeight: 700, color: "#0f172a", margin: "8px 0" }} data-testid="text-plan-name">
            “{cert.planName}”
          </div>
          {cert.planNameAr && (
            <div dir="rtl" style={{ fontSize: 18, fontWeight: 600, color: "#0f172a", marginBottom: 8 }}>
              «{cert.planNameAr}»
            </div>
          )}
          {cert.departmentName && (
            <div style={{ fontSize: 13, color: "#64748b" }}>
              Department: <strong>{cert.departmentName}</strong>
            </div>
          )}
        </div>

        {/* Spacer */}
        <div style={{ flex: 1 }} />

        {/* Footer signatures */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 24, alignItems: "end", marginTop: 24 }}>
          <div style={{ textAlign: "center" }}>
            <div style={{ minHeight: 64, display: "flex", alignItems: "flex-end", justifyContent: "center" }}>
              {branding?.signatureUrl && (
                <img src={branding.signatureUrl} alt="Signature" style={{ maxHeight: 60, maxWidth: 180, objectFit: "contain" }} data-testid="img-signature" />
              )}
            </div>
            <div style={{ borderTop: "1px solid #475569", marginTop: 6, paddingTop: 6 }}>
              <div style={{ fontWeight: 700, fontSize: 14 }}>{branding?.directorName || cert.approvedBy || "—"}</div>
              <div style={{ fontSize: 11, color: "#64748b" }}>{branding?.directorTitle || "Lab Director"}</div>
            </div>
          </div>

          <div style={{ textAlign: "center" }}>
            <div style={{ minHeight: 64, display: "flex", alignItems: "flex-end", justifyContent: "center", gap: 8 }}>
              {qrDataUrl && <img src={qrDataUrl} alt="QR" style={{ width: 70, height: 70 }} data-testid="img-qr" />}
              {branding?.stampUrl && (
                <img src={branding.stampUrl} alt="Stamp" style={{ maxHeight: 80, maxWidth: 110, objectFit: "contain", opacity: 0.92 }} data-testid="img-stamp" />
              )}
            </div>
            <div style={{ marginTop: 6, fontSize: 10, color: "#64748b" }}>
              Scan to verify · امسح للتحقق
            </div>
          </div>

          <div style={{ textAlign: "center" }}>
            <div style={{ minHeight: 64, display: "flex", alignItems: "flex-end", justifyContent: "center" }}>
              {/* trainer/QM line */}
            </div>
            <div style={{ borderTop: "1px solid #475569", marginTop: 6, paddingTop: 6 }}>
              <div style={{ fontWeight: 700, fontSize: 14 }}>{branding?.qmName || cert.trainerName || "—"}</div>
              <div style={{ fontSize: 11, color: "#64748b" }}>{branding?.qmTitle || "Quality Manager"}</div>
            </div>
          </div>
        </div>

        {/* Dates */}
        <div style={{ display: "flex", justifyContent: "space-between", marginTop: 18, fontSize: 12, color: "#475569", borderTop: "1px solid #e2e8f0", paddingTop: 10 }}>
          <div>Issued: <strong>{fmt(issued)}</strong></div>
          {branding?.accreditationText && (
            <div style={{ textAlign: "center", color: "#8b6914", fontWeight: 600 }}>{branding.accreditationText}</div>
          )}
          <div>{expires ? <>Valid until: <strong>{fmt(expires)}</strong></> : "No expiry"}</div>
        </div>

        {branding?.certificateFooter && (
          <div style={{ textAlign: "center", marginTop: 6, fontSize: 11, color: "#64748b", fontStyle: "italic" }}>
            {branding.certificateFooter}
          </div>
        )}
      </div>
    </>
  );
}
