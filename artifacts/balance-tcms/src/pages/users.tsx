import React, { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useListUsers,
  useCreateUser,
  useUpdateUser,
  useDeleteUser,
  useSetUserActive,
  useResetUserPassword,
  useSetUserScopes,
  useListUserScopes,
  useListDepartments,
  useListBranches,
  useListJobTitles,
  getListUsersQueryKey,
  getListUserScopesQueryKey,
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription,
} from "@/components/ui/dialog";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useLanguage } from "@/lib/i18n";
import { Users as UsersIcon, KeyRound, Trash2, Shield, Pencil } from "lucide-react";
import { toast } from "@/hooks/use-toast";

const ROLES = ["System Admin", "Training Supervisor", "Department Head", "Employee"];

type UserRow = any;

export default function UsersPage() {
  const { t, language: lang } = useLanguage();
  const qc = useQueryClient();
  const { data: users, isLoading } = useListUsers();
  const { data: depts } = useListDepartments();
  const { data: branches } = useListBranches();
  const { data: jobTitles } = useListJobTitles();
  const create = useCreateUser();
  const update = useUpdateUser();
  const del = useDeleteUser();
  const setActive = useSetUserActive();
  const resetPw = useResetUserPassword();
  const setScopes = useSetUserScopes();
  const invalidate = () => qc.invalidateQueries({ queryKey: getListUsersQueryKey() });

  const [editing, setEditing] = useState<UserRow | null>(null);
  const [creating, setCreating] = useState(false);
  const [pwUser, setPwUser] = useState<UserRow | null>(null);
  const [scopeUser, setScopeUser] = useState<UserRow | null>(null);

  return (
    <div className="p-4 md:p-6 space-y-4">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <UsersIcon className="h-6 w-6" />
          <h1 className="text-2xl font-semibold">{t("users.title")}</h1>
        </div>
        <Button onClick={() => setCreating(true)} data-testid="button-new-user">
          {t("users.new")}
        </Button>
      </div>

      <div className="rounded-md border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("users.col.name")}</TableHead>
              <TableHead>{t("users.col.email")}</TableHead>
              <TableHead>{t("users.col.role")}</TableHead>
              <TableHead>{t("users.col.status")}</TableHead>
              <TableHead>{t("users.col.lastLogin")}</TableHead>
              <TableHead className="text-end">{t("users.col.actions")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading && <TableRow><TableCell colSpan={6}>...</TableCell></TableRow>}
            {(users as UserRow[] | undefined)?.map((u) => (
              <TableRow key={u.id} data-testid={`row-user-${u.id}`}>
                <TableCell className="font-medium">{u.fullName}</TableCell>
                <TableCell>{u.email}{u.username ? ` · ${u.username}` : ""}</TableCell>
                <TableCell>{u.role}</TableCell>
                <TableCell>
                  <Badge variant={u.active ? "default" : "secondary"}>
                    {u.active ? t("users.status.active") : t("users.status.inactive")}
                  </Badge>
                </TableCell>
                <TableCell className="text-xs text-muted-foreground">
                  {u.lastLoginAt ? new Date(u.lastLoginAt).toLocaleString(lang === "ar" ? "ar" : "en") : "—"}
                </TableCell>
                <TableCell className="text-end space-x-1 rtl:space-x-reverse">
                  <Button size="sm" variant="ghost" onClick={() => setEditing(u)} data-testid={`button-edit-user-${u.id}`}>
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setScopeUser(u)} data-testid={`button-scope-user-${u.id}`}>
                    <Shield className="h-4 w-4" />
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setPwUser(u)} data-testid={`button-pw-user-${u.id}`}>
                    <KeyRound className="h-4 w-4" />
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={async () => {
                      await setActive.mutateAsync({ id: u.id, data: { active: !u.active } }).catch((e: any) => toast({ title: "Error", description: e?.message, variant: "destructive" }));
                      invalidate();
                    }}
                    data-testid={`button-toggle-user-${u.id}`}
                  >
                    <Switch checked={u.active} />
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={async () => {
                      if (!confirm(t("users.confirmDelete"))) return;
                      await del.mutateAsync({ id: u.id }).catch((e: any) => toast({ title: "Error", description: e?.message, variant: "destructive" }));
                      invalidate();
                    }}
                    data-testid={`button-delete-user-${u.id}`}
                  >
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {(creating || editing) && (
        <UserFormDialog
          open={true}
          row={editing}
          onClose={() => { setCreating(false); setEditing(null); }}
          onSubmit={async (body: any) => {
            try {
              if (editing) await update.mutateAsync({ id: editing.id, data: body });
              else await create.mutateAsync({ data: body });
              invalidate();
              setCreating(false); setEditing(null);
              toast({ title: t("users.saved") });
            } catch (e: any) {
              toast({ title: "Error", description: e?.message, variant: "destructive" });
            }
          }}
        />
      )}

      {pwUser && (
        <ResetPwDialog
          row={pwUser}
          onClose={() => setPwUser(null)}
          onSubmit={async (password: string) => {
            try {
              await resetPw.mutateAsync({ id: pwUser.id, data: { password } });
              setPwUser(null);
              toast({ title: t("users.pwReset") });
            } catch (e: any) {
              toast({ title: "Error", description: e?.message, variant: "destructive" });
            }
          }}
        />
      )}

      {scopeUser && (
        <ScopeDialog
          row={scopeUser}
          depts={(depts as any) ?? []}
          branches={(branches as any) ?? []}
          jobTitles={(jobTitles as any) ?? []}
          onClose={() => setScopeUser(null)}
          onSubmit={async (scopes: any) => {
            try {
              await setScopes.mutateAsync({ id: scopeUser.id, data: { scopes } });
              qc.invalidateQueries({ queryKey: getListUserScopesQueryKey(scopeUser.id) });
              setScopeUser(null);
              toast({ title: t("users.scopesSaved") });
            } catch (e: any) {
              toast({ title: "Error", description: e?.message, variant: "destructive" });
            }
          }}
        />
      )}
    </div>
  );
}

function UserFormDialog({ open, row, onClose, onSubmit }: any) {
  const { t } = useLanguage();
  const [email, setEmail] = useState(row?.email ?? "");
  const [username, setUsername] = useState(row?.username ?? "");
  const [fullName, setFullName] = useState(row?.fullName ?? "");
  const [role, setRole] = useState(row?.role ?? "Training Supervisor");
  const [password, setPassword] = useState("");
  const [active, setActive] = useState<boolean>(row?.active ?? true);
  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{row ? t("users.edit") : t("users.new")}</DialogTitle>
          <DialogDescription>{t("users.formDesc")}</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div><Label>{t("users.col.email")}</Label><Input value={email} onChange={(e) => setEmail(e.target.value)} disabled={!!row} data-testid="input-email" /></div>
          <div><Label>{t("users.col.username")}</Label><Input value={username} onChange={(e) => setUsername(e.target.value)} data-testid="input-username" /></div>
          <div><Label>{t("users.col.name")}</Label><Input value={fullName} onChange={(e) => setFullName(e.target.value)} data-testid="input-fullname" /></div>
          <div>
            <Label>{t("users.col.role")}</Label>
            <Select value={role} onValueChange={setRole}>
              <SelectTrigger data-testid="select-role"><SelectValue /></SelectTrigger>
              <SelectContent>
                {ROLES.map((r) => <SelectItem key={r} value={r}>{r}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          {!row && (
            <div><Label>{t("users.col.password")}</Label><Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} data-testid="input-password" /></div>
          )}
          {row && (
            <div className="flex items-center gap-2"><Switch checked={active} onCheckedChange={setActive} /><Label>{t("users.col.status")}</Label></div>
          )}
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>{t("common.cancel")}</Button>
          <Button
            onClick={() => {
              const body: any = { fullName, role, username: username || null };
              if (!row) { body.email = email; body.password = password; }
              else { body.active = active; }
              onSubmit(body);
            }}
            data-testid="button-save-user"
          >{t("common.save")}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ResetPwDialog({ row, onClose, onSubmit }: any) {
  const { t } = useLanguage();
  const [pw, setPw] = useState("");
  return (
    <Dialog open onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("users.resetPwFor")} {row.fullName}</DialogTitle>
        </DialogHeader>
        <div><Label>{t("users.col.password")}</Label><Input type="password" value={pw} onChange={(e) => setPw(e.target.value)} data-testid="input-newpw" /></div>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>{t("common.cancel")}</Button>
          <Button onClick={() => onSubmit(pw)} disabled={pw.length < 6} data-testid="button-save-pw">{t("common.save")}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ScopeDialog({ row, depts, branches, jobTitles, onClose, onSubmit }: any) {
  const { t, language: lang } = useLanguage();
  const { data: existing } = useListUserScopes(row.id);
  const initial = React.useMemo(() => {
    const map = { all: false, dept: new Set<number>(), branch: new Set<number>(), jobTitle: new Set<number>() };
    for (const r of (existing ?? []) as any[]) {
      if (r.scopeType === "all") map.all = true;
      if (r.scopeType === "department" && r.scopeId != null) map.dept.add(r.scopeId);
      if (r.scopeType === "branch" && r.scopeId != null) map.branch.add(r.scopeId);
      if (r.scopeType === "job_title" && r.scopeId != null) map.jobTitle.add(r.scopeId);
    }
    return map;
  }, [existing]);
  const [all, setAll] = useState(initial.all);
  const [dept, setDept] = useState<Set<number>>(initial.dept);
  const [branch, setBranch] = useState<Set<number>>(initial.branch);
  const [job, setJob] = useState<Set<number>>(initial.jobTitle);
  React.useEffect(() => { setAll(initial.all); setDept(initial.dept); setBranch(initial.branch); setJob(initial.jobTitle); }, [initial]);
  const toggle = (set: Set<number>, setSet: any, id: number) => {
    const next = new Set(set); next.has(id) ? next.delete(id) : next.add(id); setSet(next);
  };
  return (
    <Dialog open onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{t("users.scopesFor")} {row.fullName}</DialogTitle>
          <DialogDescription>{t("users.scopesDesc")}</DialogDescription>
        </DialogHeader>
        <div className="space-y-4 max-h-[60vh] overflow-auto">
          <div className="flex items-center gap-2"><Switch checked={all} onCheckedChange={setAll} /><Label>{t("users.scope.all")}</Label></div>
          {!all && (
            <>
              <Section title={t("users.scope.depts")}>
                {(depts ?? []).map((d: any) => (
                  <Chip key={d.id} on={dept.has(d.id)} onClick={() => toggle(dept, setDept, d.id)} label={lang === "ar" ? d.nameAr ?? d.name : d.name} />
                ))}
              </Section>
              <Section title={t("users.scope.branches")}>
                {(branches ?? []).map((b: any) => (
                  <Chip key={b.id} on={branch.has(b.id)} onClick={() => toggle(branch, setBranch, b.id)} label={lang === "ar" ? b.nameAr ?? b.name : b.name} />
                ))}
              </Section>
              <Section title={t("users.scope.jobs")}>
                {(jobTitles ?? []).map((j: any) => (
                  <Chip key={j.id} on={job.has(j.id)} onClick={() => toggle(job, setJob, j.id)} label={j.name} />
                ))}
              </Section>
            </>
          )}
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>{t("common.cancel")}</Button>
          <Button
            data-testid="button-save-scopes"
            onClick={() => {
              const scopes: { scopeType: string; scopeId: number | null }[] = [];
              if (all) scopes.push({ scopeType: "all", scopeId: null });
              else {
                dept.forEach((id) => scopes.push({ scopeType: "department", scopeId: id }));
                branch.forEach((id) => scopes.push({ scopeType: "branch", scopeId: id }));
                job.forEach((id) => scopes.push({ scopeType: "job_title", scopeId: id }));
              }
              onSubmit(scopes);
            }}
          >{t("common.save")}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Section({ title, children }: any) {
  return (
    <div>
      <div className="text-sm font-semibold mb-2">{title}</div>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}
function Chip({ on, onClick, label }: any) {
  return (
    <button
      onClick={onClick}
      className={`px-3 py-1 rounded-full border text-sm ${on ? "bg-primary text-primary-foreground border-primary" : "bg-card hover:bg-muted"}`}
    >{label}</button>
  );
}
