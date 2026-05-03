import React from "react";
import { useGetEmployeeProfile, getGetEmployeeProfileQueryKey } from "@workspace/api-client-react";
import { useParams } from "wouter";
import { useT, useLanguage } from "@/lib/i18n";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function EmployeeProfile() {
  const t = useT();
  const { language } = useLanguage();
  const locale = language === "ar" ? "ar-SA" : "en-GB";
  const { id } = useParams<{ id: string }>();
  const { data: profile, isLoading } = useGetEmployeeProfile(Number(id), {
    query: { enabled: !!id, queryKey: getGetEmployeeProfileQueryKey(Number(id)) }
  });

  if (isLoading) return <div className="space-y-4"><Skeleton className="h-12 w-1/3" /><Skeleton className="h-64 w-full" /></div>;
  if (!profile) return <div>{t("state.employeeNotFound")}</div>;

  const { employee, trainingPlans, exams, competencies, certificates } = profile;
  const statusKey = employee.status === "ACTIVE" ? "status.active" : "status.inactive";

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold">{employee.fullName} <span className="text-muted-foreground font-normal text-lg">({employee.fullNameAr})</span></h1>
          <p className="text-muted-foreground">{employee.jobTitleName} - {employee.departmentName}</p>
        </div>
        <Badge variant={employee.status === "ACTIVE" ? "default" : "secondary"}>{t(statusKey)}</Badge>
      </div>

      <Tabs defaultValue="info">
        <TabsList>
          <TabsTrigger value="info">{t("profile.tab.info")}</TabsTrigger>
          <TabsTrigger value="plans">{t("profile.tab.plans")} ({trainingPlans.length})</TabsTrigger>
          <TabsTrigger value="exams">{t("profile.tab.exams")} ({exams.length})</TabsTrigger>
          <TabsTrigger value="competencies">{t("profile.tab.competencies")} ({competencies.length})</TabsTrigger>
          <TabsTrigger value="certificates">{t("profile.tab.certificates")} ({certificates.length})</TabsTrigger>
        </TabsList>
        <TabsContent value="info">
          <Card>
            <CardHeader><CardTitle>{t("label.employeeDetails")}</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              <p><strong>{t("label.employeeNumber")}:</strong> {employee.employeeNumber}</p>
              <p><strong>{t("label.email")}:</strong> {employee.email}</p>
              <p><strong>{t("label.phone")}:</strong> {employee.phone || "—"}</p>
              <p><strong>{t("label.branch")}:</strong> {employee.branchName || "—"}</p>
              <p><strong>{t("label.hireDate")}:</strong> {employee.hireDate ? new Date(employee.hireDate).toLocaleDateString(locale) : "—"}</p>
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="plans">
          <Card><CardContent className="p-4">
            {trainingPlans.length === 0 ? <p className="text-muted-foreground">{t("profile.noPlans")}</p> : (
              <ul className="divide-y">
                {trainingPlans.map(p => (
                  <li key={p.id} className="py-2 flex justify-between">
                    <span><strong>{p.name}</strong> <span className="text-muted-foreground text-sm">— {p.trainingType}</span></span>
                    <Badge variant={p.status === "Active" ? "default" : "outline"}>{t(p.status === "Active" ? "status.active" : "status.inactive")}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </CardContent></Card>
        </TabsContent>
        <TabsContent value="exams">
          <Card><CardContent className="p-4">
            {exams.length === 0 ? <p className="text-muted-foreground">{t("profile.noExams")}</p> : (
              <ul className="divide-y">
                {exams.map(e => (
                  <li key={e.id} className="py-2 flex justify-between">
                    <span><strong>{e.examTitle}</strong> <span className="text-muted-foreground text-sm">— {new Date(e.finishedAt || e.startedAt).toLocaleDateString(locale)}</span></span>
                    <Badge variant={e.passed ? "default" : "destructive"}>{e.score}% {t(e.passed ? "status.passed" : "status.failed")}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </CardContent></Card>
        </TabsContent>
        <TabsContent value="competencies">
          <Card><CardContent className="p-4">
            {competencies.length === 0 ? <p className="text-muted-foreground">{t("profile.noCompetencies")}</p> : (
              <ul className="divide-y">
                {competencies.map(c => (
                  <li key={c.id} className="py-2 flex justify-between">
                    <span><strong>{c.planName}</strong> <span className="text-muted-foreground text-sm">— {new Date(c.assessmentDate).toLocaleDateString(locale)}</span></span>
                    <Badge variant={c.overallResult === "Pass" ? "default" : "destructive"}>{t(c.overallResult === "Pass" ? "status.pass" : c.overallResult === "Fail" ? "status.fail" : "status.conditional")}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </CardContent></Card>
        </TabsContent>
        <TabsContent value="certificates">
          <Card><CardContent className="p-4">
            {certificates.length === 0 ? <p className="text-muted-foreground">{t("profile.noCertificates")}</p> : (
              <ul className="divide-y">
                {certificates.map(c => (
                  <li key={c.id} className="py-2 flex justify-between">
                    <span><strong>{c.certificateNumber}</strong> <span className="text-muted-foreground text-sm">— {c.planName}</span></span>
                    <span className="text-sm text-muted-foreground">{t("label.issued")} {new Date(c.issuedAt).toLocaleDateString(locale)}</span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent></Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
