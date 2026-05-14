import React from "react";
import { useListMyCertificates } from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Link } from "wouter";
import { Award, ExternalLink } from "lucide-react";
import { useT, useLanguage } from "@/lib/i18n";

export default function PortalCertificates() {
  const t = useT();
  const { language } = useLanguage();
  const { data: certs = [], isLoading } = useListMyCertificates();
  const fmt = (d: string | Date) =>
    new Date(d).toLocaleDateString(language === "ar" ? "ar-SA" : "en-GB", { year: "numeric", month: "long", day: "numeric" });

  if (isLoading) return <div className="text-muted-foreground">{t("status.loading")}</div>;

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold flex items-center gap-2"><Award className="w-6 h-6" /> {t("portal.certificates.title")}</h1>
      {certs.length === 0 ? (
        <Card><CardContent className="p-8 text-center text-muted-foreground">{t("portal.certificates.empty")}</CardContent></Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {certs.map((c: any) => {
            const expires = c.expiresAt ? new Date(c.expiresAt) : null;
            const expired = expires && expires < new Date();
            return (
              <Card key={c.id} className="hover:shadow-md transition-shadow">
                <CardContent className="p-6 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-semibold">{language === "ar" && c.planNameAr ? c.planNameAr : c.planName}</div>
                      <div className="text-xs text-muted-foreground">{c.certificateNumber}</div>
                    </div>
                    <Badge variant={expired ? "destructive" : "default"}>
                      {expired ? t("portal.certificates.expired") : t("portal.certificates.valid")}
                    </Badge>
                  </div>
                  <div className="text-sm text-muted-foreground">
                    <div>{t("portal.certificates.issued")}: {fmt(c.issuedAt)}</div>
                    {expires && <div>{t("portal.certificates.expires")}: {fmt(expires)}</div>}
                  </div>
                  <div className="flex gap-2 pt-2">
                    <Button asChild variant="default" size="sm">
                      <Link href={`/portal/certificates/${c.id}`}>
                        <ExternalLink className="w-4 h-4 me-1" />
                        {t("portal.certificates.viewPrint")}
                      </Link>
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
