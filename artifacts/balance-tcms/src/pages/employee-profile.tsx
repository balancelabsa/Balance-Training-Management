import React from "react";
import { useGetEmployeeProfile, getGetEmployeeProfileQueryKey } from "@workspace/api-client-react";
import { useParams } from "wouter";
import { PageHeader } from "@/components/PageHeader";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function EmployeeProfile() {
  const { id } = useParams<{ id: string }>();
  const { data: profile, isLoading } = useGetEmployeeProfile(Number(id), {
    query: { enabled: !!id, queryKey: getGetEmployeeProfileQueryKey(Number(id)) }
  });

  if (isLoading) return <div className="space-y-4"><Skeleton className="h-12 w-1/3" /><Skeleton className="h-64 w-full" /></div>;
  if (!profile) return <div>Employee not found.</div>;

  const { employee, trainingPlans, exams, competencies, certificates, auditLogs } = profile;

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold">{employee.fullName} <span className="text-muted-foreground font-normal text-lg">({employee.fullNameAr})</span></h1>
          <p className="text-muted-foreground">{employee.jobTitleName} - {employee.departmentName}</p>
        </div>
        <Badge variant={employee.status === "ACTIVE" ? "default" : "secondary"}>{employee.status}</Badge>
      </div>

      <Tabs defaultValue="info">
        <TabsList>
          <TabsTrigger value="info">Info</TabsTrigger>
          <TabsTrigger value="plans">Training Plans ({trainingPlans.length})</TabsTrigger>
          <TabsTrigger value="exams">Exams ({exams.length})</TabsTrigger>
          <TabsTrigger value="competencies">Competencies ({competencies.length})</TabsTrigger>
          <TabsTrigger value="certificates">Certificates ({certificates.length})</TabsTrigger>
        </TabsList>
        <TabsContent value="info">
          <Card>
            <CardHeader><CardTitle>Employee Details</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              <p><strong>Employee Number:</strong> {employee.employeeNumber}</p>
              <p><strong>Email:</strong> {employee.email}</p>
              <p><strong>Phone:</strong> {employee.phone || "-"}</p>
              <p><strong>Branch:</strong> {employee.branchName || "-"}</p>
              <p><strong>Hire Date:</strong> {employee.hireDate ? new Date(employee.hireDate).toLocaleDateString() : "-"}</p>
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="plans">
          <Card><CardContent className="p-4">
            {trainingPlans.length === 0 ? <p className="text-muted-foreground">No assigned plans.</p> : (
              <ul className="divide-y">
                {trainingPlans.map(p => (
                  <li key={p.id} className="py-2 flex justify-between">
                    <span><strong>{p.name}</strong> <span className="text-muted-foreground text-sm">— {p.trainingType}</span></span>
                    <Badge variant={p.status === "Active" ? "default" : "outline"}>{p.status}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </CardContent></Card>
        </TabsContent>
        <TabsContent value="exams">
          <Card><CardContent className="p-4">
            {exams.length === 0 ? <p className="text-muted-foreground">No exam attempts.</p> : (
              <ul className="divide-y">
                {exams.map(e => (
                  <li key={e.id} className="py-2 flex justify-between">
                    <span><strong>{e.examTitle}</strong> <span className="text-muted-foreground text-sm">— {new Date(e.finishedAt || e.startedAt).toLocaleDateString()}</span></span>
                    <Badge variant={e.passed ? "default" : "destructive"}>{e.score}% {e.passed ? "Pass" : "Fail"}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </CardContent></Card>
        </TabsContent>
        <TabsContent value="competencies">
          <Card><CardContent className="p-4">
            {competencies.length === 0 ? <p className="text-muted-foreground">No competency records.</p> : (
              <ul className="divide-y">
                {competencies.map(c => (
                  <li key={c.id} className="py-2 flex justify-between">
                    <span><strong>{c.planName}</strong> <span className="text-muted-foreground text-sm">— {new Date(c.assessmentDate).toLocaleDateString()}</span></span>
                    <Badge variant={c.overallResult === "Pass" ? "default" : "destructive"}>{c.overallResult}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </CardContent></Card>
        </TabsContent>
        <TabsContent value="certificates">
          <Card><CardContent className="p-4">
            {certificates.length === 0 ? <p className="text-muted-foreground">No certificates issued.</p> : (
              <ul className="divide-y">
                {certificates.map(c => (
                  <li key={c.id} className="py-2 flex justify-between">
                    <span><strong>{c.certificateNumber}</strong> <span className="text-muted-foreground text-sm">— {c.planName}</span></span>
                    <span className="text-sm text-muted-foreground">Issued {new Date(c.issuedAt).toLocaleDateString()}</span>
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
