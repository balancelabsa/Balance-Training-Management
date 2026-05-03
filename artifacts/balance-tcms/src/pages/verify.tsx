import React, { useEffect, useState } from "react";
import { useParams } from "wouter";
import { useVerifyCertificate, getVerifyCertificateQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CheckCircle2, XCircle } from "lucide-react";

export default function Verify() {
  const { code } = useParams<{ code: string }>();
  const { data, isLoading, error } = useVerifyCertificate(code, {
    query: { enabled: !!code, queryKey: getVerifyCertificateQueryKey(code), retry: false },
  });
  const [branding, setBranding] = useState<{ labName: string | null; labNameAr: string | null; logoUrl: string | null } | null>(null);
  useEffect(() => {
    void fetch("/api/branding").then((r) => (r.ok ? r.json() : null)).then((b) => b && setBranding(b));
  }, []);

  return (
    <div className="min-h-screen flex items-center justify-center bg-muted/30 p-4">
      <Card className="max-w-xl w-full">
        <CardHeader className="flex flex-row items-center gap-3">
          {branding?.logoUrl && <img src={branding.logoUrl} alt="logo" className="h-10 w-auto object-contain" />}
          <div>
            <CardTitle>Certificate Verification</CardTitle>
            {branding?.labName && <p className="text-xs text-muted-foreground mt-0.5">{branding.labName}</p>}
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="text-muted-foreground">Verifying...</p>
          ) : error || !data ? (
            <div className="flex items-start gap-3 text-destructive">
              <XCircle className="w-6 h-6 mt-0.5" />
              <div>
                <p className="font-semibold">Certificate not found or invalid</p>
                <p className="text-sm text-muted-foreground">Code: {code}</p>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-start gap-3 text-emerald-600">
                <CheckCircle2 className="w-6 h-6 mt-0.5" />
                <div>
                  <p className="font-semibold">Valid certificate</p>
                  <p className="text-sm text-muted-foreground">Issued by Balance Medical Laboratories</p>
                </div>
              </div>
              <div className="space-y-2 text-sm border-t pt-4">
                <div><span className="text-muted-foreground">Certificate No.:</span> <strong>{data.certificateNumber}</strong></div>
                <div><span className="text-muted-foreground">Holder:</span> {data.employeeName}</div>
                <div><span className="text-muted-foreground">Training Plan:</span> {data.planName}</div>
                <div><span className="text-muted-foreground">Issued:</span> {new Date(data.issuedAt).toLocaleDateString()}</div>
                <div>
                  <span className="text-muted-foreground">Expires:</span>{" "}
                  {data.expiresAt ? (
                    <>
                      {new Date(data.expiresAt).toLocaleDateString()}{" "}
                      {new Date(data.expiresAt) < new Date() ? (
                        <Badge variant="destructive">Expired</Badge>
                      ) : (
                        <Badge>Active</Badge>
                      )}
                    </>
                  ) : (
                    "—"
                  )}
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
