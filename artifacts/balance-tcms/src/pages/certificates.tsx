import React from "react";
import { useListCertificates } from "@workspace/api-client-react";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { Award } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";

export default function Certificates() {
  const { data: certificates, isLoading } = useListCertificates();

  return (
    <div className="space-y-6">
      <PageHeader titleKey="nav.certificates" />
      
      {!isLoading && (!certificates || certificates.length === 0) ? (
        <EmptyState
          icon={Award}
          titleKey="No certificates found"
          descriptionKey="Issue your first certificate after a training plan is completed."
        />
      ) : (
        <div className="bg-card border rounded-lg overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Certificate No.</TableHead>
                <TableHead>Employee</TableHead>
                <TableHead>Training Plan</TableHead>
                <TableHead>Issue Date</TableHead>
                <TableHead>Expiry</TableHead>
                <TableHead></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {certificates?.map((cert) => (
                <TableRow key={cert.id}>
                  <TableCell className="font-medium">{cert.certificateNumber}</TableCell>
                  <TableCell>{cert.employeeName}</TableCell>
                  <TableCell>{cert.planName}</TableCell>
                  <TableCell>{new Date(cert.issuedAt).toLocaleDateString()}</TableCell>
                  <TableCell>{cert.expiresAt ? new Date(cert.expiresAt).toLocaleDateString() : "-"}</TableCell>
                  <TableCell className="text-right">
                    <Button variant="ghost" size="sm" asChild>
                      <Link href={`/certificates/${cert.id}`}>View</Link>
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
