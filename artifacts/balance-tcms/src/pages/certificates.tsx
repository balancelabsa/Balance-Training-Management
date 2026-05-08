import React from "react";
import { useListCertificates } from "@workspace/api-client-react";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { useT, useLanguage } from "@/lib/i18n";
import { useDisplayName } from "@/lib/display";
import { Award } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";

export default function Certificates() {
  const t = useT();
  const { language } = useLanguage();
  const pick = useDisplayName();
  const { data: certificates, isLoading } = useListCertificates();
  const locale = language === "ar" ? "ar-SA" : "en-GB";

  return (
    <div className="space-y-6">
      <PageHeader titleKey="nav.certificates" />

      {!isLoading && (!certificates || certificates.length === 0) ? (
        <EmptyState
          icon={Award}
          titleKey="cert.empty.title"
          descriptionKey="cert.empty.desc"
        />
      ) : (
        <div className="bg-card border rounded-lg overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("label.certificateNo")}</TableHead>
                <TableHead>{t("label.employee")}</TableHead>
                <TableHead>{t("label.trainingPlan")}</TableHead>
                <TableHead>{t("label.issueDate")}</TableHead>
                <TableHead>{t("label.expiry")}</TableHead>
                <TableHead></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {certificates?.map((cert: any) => (
                <TableRow key={cert.id}>
                  <TableCell className="font-medium">{cert.certificateNumber}</TableCell>
                  <TableCell>{pick(cert.employeeName, cert.employeeNameAr)}</TableCell>
                  <TableCell>{pick(cert.planName, cert.planNameAr)}</TableCell>
                  <TableCell>{new Date(cert.issuedAt).toLocaleDateString(locale)}</TableCell>
                  <TableCell>{cert.expiresAt ? new Date(cert.expiresAt).toLocaleDateString(locale) : "—"}</TableCell>
                  <TableCell className="text-right">
                    <Button variant="ghost" size="sm" asChild>
                      <Link href={`/certificates/${cert.id}`}>{t("action.view")}</Link>
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
