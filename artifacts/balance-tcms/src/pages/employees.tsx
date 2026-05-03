import React, { useState } from "react";
import {
  useListEmployees,
  useCreateEmployee,
  useListDepartments,
  useListJobTitles,
  useListBranches,
  getListEmployeesQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { Users } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Link } from "wouter";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useT } from "@/lib/i18n";

export default function Employees() {
  const t = useT();
  const { data: employees, isLoading } = useListEmployees();
  const [open, setOpen] = useState(false);

  return (
    <div className="space-y-6">
      <PageHeader titleKey="nav.employees" actionKey="action.create" onAction={() => setOpen(true)} />

      {!isLoading && (!employees || employees.length === 0) ? (
        <EmptyState
          icon={Users}
          titleKey="No employees found"
          descriptionKey="Add your first employee to get started."
          actionKey="action.create"
          onAction={() => setOpen(true)}
        />
      ) : (
        <div className="bg-card border rounded-lg overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("employees.col.name") || "Employee"}</TableHead>
                <TableHead>{t("employees.col.dept") || "Department"}</TableHead>
                <TableHead>{t("employees.col.job") || "Job Title"}</TableHead>
                <TableHead>{t("employees.col.status") || "Status"}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {employees?.map((emp) => (
                <TableRow key={emp.id}>
                  <TableCell>
                    <Link href={`/employees/${emp.id}`} className="font-medium hover:underline">
                      {emp.fullName}
                    </Link>
                    <div className="text-sm text-muted-foreground">{emp.employeeNumber}</div>
                  </TableCell>
                  <TableCell>{emp.departmentName || "-"}</TableCell>
                  <TableCell>{emp.jobTitleName || "-"}</TableCell>
                  <TableCell>
                    <Badge variant={emp.status === "ACTIVE" ? "default" : "secondary"}>{emp.status}</Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {open && <EmployeeDialog onClose={() => setOpen(false)} />}
    </div>
  );
}

function EmployeeDialog({ onClose }: { onClose: () => void }) {
  const t = useT();
  const qc = useQueryClient();
  const { data: departments } = useListDepartments();
  const { data: jobTitles } = useListJobTitles();
  const { data: branches } = useListBranches();

  const [employeeNumber, setEmployeeNumber] = useState("");
  const [fullName, setFullName] = useState("");
  const [fullNameAr, setFullNameAr] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [departmentId, setDepartmentId] = useState("none");
  const [jobTitleId, setJobTitleId] = useState("none");
  const [branchId, setBranchId] = useState("none");
  const [hireDate, setHireDate] = useState(new Date().toISOString().slice(0, 10));
  const [status, setStatus] = useState("ACTIVE");
  const [error, setError] = useState<string | null>(null);

  const mut = useCreateEmployee({
    mutation: {
      onSuccess: () => {
        qc.invalidateQueries({ queryKey: getListEmployeesQueryKey() });
        onClose();
      },
      onError: (e: any) => setError(e?.message || "Failed to create employee"),
    },
  });

  const submit = () => {
    setError(null);
    mut.mutate({
      data: {
        employeeNumber,
        fullName,
        fullNameAr,
        email,
        phone: phone || null,
        departmentId: departmentId === "none" ? null : Number(departmentId),
        jobTitleId: jobTitleId === "none" ? null : Number(jobTitleId),
        branchId: branchId === "none" ? null : Number(branchId),
        hireDate,
        status,
      },
    });
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t("employees.add") || "Add Employee"}</DialogTitle>
        </DialogHeader>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <Label>Employee Number *</Label>
            <Input value={employeeNumber} onChange={(e) => setEmployeeNumber(e.target.value)} data-testid="input-employee-number" />
          </div>
          <div>
            <Label>Email *</Label>
            <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} data-testid="input-email" />
          </div>
          <div>
            <Label>Full Name (EN) *</Label>
            <Input value={fullName} onChange={(e) => setFullName(e.target.value)} data-testid="input-fullname-en" />
          </div>
          <div>
            <Label>Full Name (AR) *</Label>
            <Input value={fullNameAr} onChange={(e) => setFullNameAr(e.target.value)} dir="rtl" data-testid="input-fullname-ar" />
          </div>
          <div>
            <Label>Phone</Label>
            <Input value={phone} onChange={(e) => setPhone(e.target.value)} />
          </div>
          <div>
            <Label>Hire Date</Label>
            <Input type="date" value={hireDate} onChange={(e) => setHireDate(e.target.value)} />
          </div>
          <div>
            <Label>Department</Label>
            <Select value={departmentId} onValueChange={setDepartmentId}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">—</SelectItem>
                {departments?.map((d: any) => <SelectItem key={d.id} value={String(d.id)}>{d.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Job Title</Label>
            <Select value={jobTitleId} onValueChange={setJobTitleId}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">—</SelectItem>
                {jobTitles?.map((j: any) => <SelectItem key={j.id} value={String(j.id)}>{j.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Branch</Label>
            <Select value={branchId} onValueChange={setBranchId}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">—</SelectItem>
                {branches?.map((b: any) => <SelectItem key={b.id} value={String(b.id)}>{b.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Status</Label>
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="ACTIVE">Active</SelectItem>
                <SelectItem value="INACTIVE">Inactive</SelectItem>
                <SelectItem value="ON_LEAVE">On Leave</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        {error && <p className="text-sm text-destructive">{error}</p>}
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>{t("action.cancel") || "Cancel"}</Button>
          <Button
            onClick={submit}
            disabled={mut.isPending || !employeeNumber || !fullName || !fullNameAr || !email}
            data-testid="button-save-employee"
          >
            {t("action.save") || "Save"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
