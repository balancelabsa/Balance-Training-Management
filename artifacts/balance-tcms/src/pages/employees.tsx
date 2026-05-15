import React, { useState } from "react";
import {
  useListEmployees,
  useCreateEmployee,
  useListDepartments,
  useListJobTitles,
  useListBranches,
  getListEmployeesQueryKey,
  useGetEmployeeAccount,
  useCreateEmployeeAccount,
  useUpdateEmployeeAccount,
  useDeleteEmployeeAccount,
  useResetEmployeePassword,
  getGetEmployeeAccountQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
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
import { useT, useLanguage } from "@/lib/i18n";
import { useStatusLabel } from "@/lib/translations";
import { pickName, useDisplayName } from "@/lib/display";
import { VersionHistoryDialog, HistoryButton } from "@/components/VersionHistoryDialog";

export default function Employees() {
  const t = useT();
  const { language } = useLanguage();
  const pick = useDisplayName();
  const statusLabel = useStatusLabel();
  const { data: employees, isLoading } = useListEmployees();
  const [open, setOpen] = useState(false);
  const [accountFor, setAccountFor] = useState<number | null>(null);
  const [historyId, setHistoryId] = useState<number | null>(null);

  return (
    <div className="space-y-6">
      <PageHeader titleKey="nav.employees" actionKey="action.create" onAction={() => setOpen(true)} />

      {!isLoading && (!employees || employees.length === 0) ? (
        <EmptyState
          icon={Users}
          titleKey="employees.empty.title"
          descriptionKey="employees.empty.desc"
          actionKey="action.create"
          onAction={() => setOpen(true)}
        />
      ) : (
        <div className="bg-card border rounded-lg overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("employees.col.name")}</TableHead>
                <TableHead>{t("employees.col.dept")}</TableHead>
                <TableHead>{t("employees.col.job")}</TableHead>
                <TableHead>{t("employees.col.status")}</TableHead>
                <TableHead className="text-end"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {employees?.map((emp: any) => (
                <TableRow key={emp.id}>
                  <TableCell>
                    <Link href={`/employees/${emp.id}`} className="font-medium hover:underline">
                      {pick(emp.fullName, emp.fullNameAr)}
                    </Link>
                    <div className="text-sm text-muted-foreground">{emp.employeeNumber}</div>
                  </TableCell>
                  <TableCell>{pick(emp.departmentName, emp.departmentNameAr) || "—"}</TableCell>
                  <TableCell>{pick(emp.jobTitleName, emp.jobTitleNameAr) || "—"}</TableCell>
                  <TableCell>
                    <Badge variant={emp.status === "ACTIVE" || emp.status === "Active" ? "default" : "secondary"}>{statusLabel(emp.status)}</Badge>
                  </TableCell>
                  <TableCell className="text-end">
                    <div className="inline-flex items-center gap-1">
                      <Button size="sm" variant="outline" onClick={() => setAccountFor(emp.id)} data-testid={`button-account-${emp.id}`}>
                        {t("employees.account.button")}
                      </Button>
                      <HistoryButton module="employees" entityId={emp.id} onOpen={setHistoryId} />
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {open && <EmployeeDialog onClose={() => setOpen(false)} />}
      {accountFor !== null && <AccountDialog employeeId={accountFor} onClose={() => setAccountFor(null)} />}
      <VersionHistoryDialog
        open={historyId != null}
        onClose={() => setHistoryId(null)}
        module="employees"
        entityId={historyId}
      />
    </div>
  );
}

function EmployeeDialog({ onClose }: { onClose: () => void }) {
  const t = useT();
  const { language } = useLanguage();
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
      onSuccess: () => { qc.invalidateQueries({ queryKey: getListEmployeesQueryKey() }); onClose(); },
      onError: (e: any) => setError(e?.message || t("error.generic")),
    },
  });

  const submit = () => {
    setError(null);
    mut.mutate({
      data: {
        employeeNumber, fullName, fullNameAr, email, phone: phone || null,
        departmentId: departmentId === "none" ? null : Number(departmentId),
        jobTitleId: jobTitleId === "none" ? null : Number(jobTitleId),
        branchId: branchId === "none" ? null : Number(branchId),
        hireDate, status,
      },
    });
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>{t("employees.add")}</DialogTitle></DialogHeader>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <Label>{t("label.employeeNumber")} *</Label>
            <Input value={employeeNumber} onChange={(e) => setEmployeeNumber(e.target.value)} data-testid="input-employee-number" />
          </div>
          <div>
            <Label>{t("label.email")} *</Label>
            <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} data-testid="input-email" />
          </div>
          <div>
            <Label>{t("label.fullNameEn")} *</Label>
            <Input value={fullName} onChange={(e) => setFullName(e.target.value)} data-testid="input-fullname-en" />
          </div>
          <div>
            <Label>{t("label.fullNameAr")} *</Label>
            <Input value={fullNameAr} onChange={(e) => setFullNameAr(e.target.value)} dir="rtl" data-testid="input-fullname-ar" />
          </div>
          <div>
            <Label>{t("label.phone")}</Label>
            <Input value={phone} onChange={(e) => setPhone(e.target.value)} />
          </div>
          <div>
            <Label>{t("label.hireDate")}</Label>
            <Input type="date" value={hireDate} onChange={(e) => setHireDate(e.target.value)} />
          </div>
          <div>
            <Label>{t("label.department")}</Label>
            <Select value={departmentId} onValueChange={setDepartmentId}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">—</SelectItem>
                {departments?.map((d: any) => <SelectItem key={d.id} value={String(d.id)}>{pickName(d.name, d.nameAr, language)}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>{t("label.jobTitle")}</Label>
            <Select value={jobTitleId} onValueChange={setJobTitleId}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">—</SelectItem>
                {jobTitles?.map((j: any) => <SelectItem key={j.id} value={String(j.id)}>{pickName(j.name, j.nameAr, language)}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>{t("label.branch")}</Label>
            <Select value={branchId} onValueChange={setBranchId}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">—</SelectItem>
                {branches?.map((b: any) => <SelectItem key={b.id} value={String(b.id)}>{pickName(b.name, b.nameAr, language)}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>{t("label.status")}</Label>
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="ACTIVE">{t("status.active")}</SelectItem>
                <SelectItem value="INACTIVE">{t("status.inactive")}</SelectItem>
                <SelectItem value="ON_LEAVE">{t("status.onLeave")}</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        {error && <p className="text-sm text-destructive">{error}</p>}
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>{t("action.cancel")}</Button>
          <Button onClick={submit} disabled={mut.isPending || !employeeNumber || !fullName || !fullNameAr || !email} data-testid="button-save-employee">{t("action.save")}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function AccountDialog({ employeeId, onClose }: { employeeId: number; onClose: () => void }) {
  const t = useT();
  const { toast } = useToast();
  const qc = useQueryClient();
  const { data: account, isLoading } = useGetEmployeeAccount(employeeId);
  const createMut = useCreateEmployeeAccount();
  const updateMut = useUpdateEmployeeAccount();
  const resetMut = useResetEmployeePassword();
  const deleteMut = useDeleteEmployeeAccount();

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  React.useEffect(() => {
    if (account && (account as any).username) setUsername((account as any).username);
  }, [account]);

  const invalidate = () => {
    void qc.invalidateQueries({ queryKey: getGetEmployeeAccountQueryKey(employeeId) });
  };

  const onCreate = async () => {
    setError(null);
    try {
      await createMut.mutateAsync({ id: employeeId, data: { username, password } });
      toast({ title: t("employees.account.saved") });
      setPassword("");
      invalidate();
    } catch (e: any) { setError(String(e?.message || e)); }
  };
  const onUpdate = async (patch: any) => {
    setError(null);
    try {
      await updateMut.mutateAsync({ id: employeeId, data: patch });
      toast({ title: t("employees.account.saved") });
      invalidate();
    } catch (e: any) { setError(String(e?.message || e)); }
  };
  const onReset = async () => {
    setError(null);
    try {
      await resetMut.mutateAsync({ id: employeeId, data: { password: newPassword } });
      toast({ title: t("employees.account.saved") });
      setNewPassword("");
    } catch (e: any) { setError(String(e?.message || e)); }
  };
  const onDelete = async () => {
    if (!confirm(t("employees.account.confirmDelete"))) return;
    setError(null);
    try {
      await deleteMut.mutateAsync({ id: employeeId });
      toast({ title: t("employees.account.saved") });
      invalidate();
      onClose();
    } catch (e: any) { setError(String(e?.message || e)); }
  };

  const acc: any = account;
  const exists = !!acc?.username;

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader><DialogTitle>{t("employees.account.title")}</DialogTitle></DialogHeader>
        {isLoading ? (
          <div className="text-muted-foreground">{t("status.loading")}</div>
        ) : !exists ? (
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">{t("employees.account.none")}</p>
            <div>
              <Label>{t("employees.account.username")}</Label>
              <Input value={username} onChange={(e) => setUsername(e.target.value)} data-testid="input-account-username" />
            </div>
            <div>
              <Label>{t("employees.account.password")}</Label>
              <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} data-testid="input-account-password" />
            </div>
            {error && <p className="text-sm text-destructive break-words">{error}</p>}
            <DialogFooter>
              <Button variant="outline" onClick={onClose}>{t("action.cancel")}</Button>
              <Button onClick={onCreate} disabled={createMut.isPending || !username || !password} data-testid="button-account-create">
                {t("employees.account.create")}
              </Button>
            </DialogFooter>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="text-sm">
              <div><span className="text-muted-foreground">{t("employees.account.username")}:</span> <span className="font-medium">{acc.username}</span></div>
              <div><span className="text-muted-foreground">{t("employees.account.lastLogin")}:</span> <span className="font-medium">{acc.lastLoginAt ? new Date(acc.lastLoginAt).toLocaleString() : t("employees.account.never")}</span></div>
              <div className="mt-2"><Badge variant={acc.active ? "default" : "secondary"}>{acc.active ? t("status.active") : t("status.inactive")}</Badge></div>
            </div>
            <div className="border-t pt-3 space-y-2">
              <Label>{t("employees.account.newPassword")}</Label>
              <div className="flex gap-2">
                <Input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} data-testid="input-account-new-password" />
                <Button onClick={onReset} disabled={resetMut.isPending || !newPassword} data-testid="button-account-reset">
                  {t("employees.account.reset")}
                </Button>
              </div>
            </div>
            {error && <p className="text-sm text-destructive break-words">{error}</p>}
            <DialogFooter className="flex-wrap gap-2">
              <Button variant="outline" onClick={() => onUpdate({ active: !acc.active })} disabled={updateMut.isPending}>
                {acc.active ? t("employees.account.suspend") : t("employees.account.activate")}
              </Button>
              <Button variant="destructive" onClick={onDelete} disabled={deleteMut.isPending} data-testid="button-account-delete">
                {t("employees.account.delete")}
              </Button>
              <Button onClick={onClose}>{t("action.close")}</Button>
            </DialogFooter>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
