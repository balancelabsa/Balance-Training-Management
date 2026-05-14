import React, { useMemo, useState } from "react";
import { useListAuditLogs } from "@workspace/api-client-react";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { useLanguage } from "@/lib/i18n";
import { ScrollText } from "lucide-react";

export default function AuditTrailPage() {
  const { t, language: lang } = useLanguage();
  const [moduleFilter, setModuleFilter] = useState<string>("__all");
  const [search, setSearch] = useState("");
  const { data, isLoading } = useListAuditLogs(
    moduleFilter === "__all" ? {} : { module: moduleFilter },
  );
  const rows = (data as any[] | undefined) ?? [];
  const modules = useMemo(() => Array.from(new Set(rows.map((r) => r.module))).sort(), [rows]);
  const filtered = useMemo(
    () => rows.filter((r) => !search ||
      [r.action, r.userName, r.module, String(r.entityId ?? "")].join(" ").toLowerCase().includes(search.toLowerCase()),
    ),
    [rows, search],
  );
  return (
    <div className="p-4 md:p-6 space-y-4">
      <div className="flex items-center gap-2">
        <ScrollText className="h-6 w-6" />
        <h1 className="text-2xl font-semibold">{t("audit.title")}</h1>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Input
          placeholder={t("audit.searchPh")}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="max-w-xs"
          data-testid="input-audit-search"
        />
        <Select value={moduleFilter} onValueChange={setModuleFilter}>
          <SelectTrigger className="w-48" data-testid="select-audit-module"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="__all">{t("audit.allModules")}</SelectItem>
            {modules.map((m) => <SelectItem key={m} value={m}>{m}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
      <div className="rounded-md border bg-card overflow-auto max-h-[70vh]">
        <table className="w-full text-sm">
          <thead className="sticky top-0 bg-muted/40">
            <tr className="border-b">
              <th className="text-start p-2">{t("audit.col.when")}</th>
              <th className="text-start p-2">{t("audit.col.who")}</th>
              <th className="text-start p-2">{t("audit.col.module")}</th>
              <th className="text-start p-2">{t("audit.col.action")}</th>
              <th className="text-start p-2">{t("audit.col.entity")}</th>
              <th className="text-start p-2">{t("audit.col.ip")}</th>
              <th className="text-start p-2">{t("audit.col.detail")}</th>
            </tr>
          </thead>
          <tbody>
            {isLoading && <tr><td colSpan={7} className="p-3 text-center">…</td></tr>}
            {filtered.map((r) => {
              const sec = r.module === "security" || r.action === "login-failed";
              return (
                <tr key={r.id} className="border-b align-top" data-testid={`row-audit-${r.id}`}>
                  <td className="p-2 whitespace-nowrap text-xs">{new Date(r.createdAt).toLocaleString(lang === "ar" ? "ar" : "en")}</td>
                  <td className="p-2">{r.userName ?? "—"}</td>
                  <td className="p-2"><Badge variant={sec ? "destructive" : "outline"}>{r.module}</Badge></td>
                  <td className="p-2 font-medium">{r.action}</td>
                  <td className="p-2">{r.entityId ?? "—"}</td>
                  <td className="p-2 font-mono text-xs">{r.ipAddress ?? "—"}</td>
                  <td className="p-2 text-xs max-w-md break-all">
                    {r.newData ? <code>{typeof r.newData === "string" ? r.newData : JSON.stringify(r.newData)}</code> : "—"}
                  </td>
                </tr>
              );
            })}
            {!isLoading && filtered.length === 0 && (
              <tr><td colSpan={7} className="p-6 text-center text-muted-foreground">{t("audit.empty")}</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
