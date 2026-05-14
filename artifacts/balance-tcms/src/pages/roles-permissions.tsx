import React, { useMemo, useState } from "react";
import {
  useListPermissions,
  useListRolePermissions,
  useUpdateRolePermissions,
  getListRolePermissionsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { useLanguage } from "@/lib/i18n";
import { Shield } from "lucide-react";
import { toast } from "@/hooks/use-toast";

const ROLES = ["System Admin", "Training Supervisor", "Department Head", "Employee"];

export default function RolesPermissionsPage() {
  const { t } = useLanguage();
  const qc = useQueryClient();
  const { data: perms } = useListPermissions();
  const { data: rolePerms } = useListRolePermissions();
  const update = useUpdateRolePermissions();

  const matrix = useMemo(() => {
    const m: Record<string, Record<string, boolean>> = {};
    for (const r of ROLES) m[r] = {};
    for (const rp of (rolePerms as any[] | undefined) ?? []) {
      if (!m[rp.role]) m[rp.role] = {};
      m[rp.role][rp.permKey] = !!rp.allowed;
    }
    return m;
  }, [rolePerms]);

  const [pending, setPending] = useState<Record<string, boolean>>({});

  const toggle = (role: string, key: string, current: boolean) => {
    const id = `${role}::${key}`;
    setPending((p) => ({ ...p, [id]: !current }));
  };

  const dirty = Object.keys(pending).length > 0;

  const onSave = async () => {
    const updates = Object.entries(pending).map(([id, allowed]) => {
      const [role, permKey] = id.split("::");
      return { role, permKey, allowed };
    });
    try {
      await update.mutateAsync({ data: { updates } });
      qc.invalidateQueries({ queryKey: getListRolePermissionsQueryKey() });
      setPending({});
      toast({ title: t("roles.saved") });
    } catch (e: any) {
      toast({ title: "Error", description: e?.message, variant: "destructive" });
    }
  };

  const groups = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const p of (perms as any[] | undefined) ?? []) {
      const grp = p.key.split(".")[0];
      const arr = map.get(grp) ?? [];
      arr.push(p.key);
      map.set(grp, arr);
    }
    return Array.from(map.entries());
  }, [perms]);

  return (
    <div className="p-4 md:p-6 space-y-4">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <Shield className="h-6 w-6" />
          <h1 className="text-2xl font-semibold">{t("roles.title")}</h1>
        </div>
        <Button onClick={onSave} disabled={!dirty || update.isPending} data-testid="button-save-roles">
          {dirty ? `${t("common.save")} (${Object.keys(pending).length})` : t("common.save")}
        </Button>
      </div>

      <div className="rounded-md border bg-card overflow-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b bg-muted/30">
              <th className="text-start p-2 sticky start-0 bg-muted/30">{t("roles.permission")}</th>
              {ROLES.map((r) => <th key={r} className="p-2 text-center">{r}</th>)}
            </tr>
          </thead>
          <tbody>
            {groups.map(([grp, keys]) => (
              <React.Fragment key={grp}>
                <tr className="bg-muted/10"><td colSpan={ROLES.length + 1} className="p-2 font-semibold uppercase text-xs">{grp}</td></tr>
                {keys.map((key) => (
                  <tr key={key} className="border-b">
                    <td className="p-2 font-mono text-xs">{key}</td>
                    {ROLES.map((role) => {
                      const id = `${role}::${key}`;
                      const current = pending[id] ?? matrix[role]?.[key] ?? false;
                      return (
                        <td key={role} className="p-2 text-center">
                          <Switch
                            checked={current}
                            onCheckedChange={() => toggle(role, key, current)}
                            data-testid={`switch-${role.replace(/\s/g, "-")}-${key}`}
                          />
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </React.Fragment>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
