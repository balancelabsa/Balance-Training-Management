import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiGet } from "@/lib/api";
import { useT, useLanguage } from "@/lib/i18n";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Printer, FileSpreadsheet } from "lucide-react";

const STATUS_COLORS: Record<string, string> = {
  Completed: "bg-green-500", ExpiringSoon: "bg-yellow-500", Expired: "bg-red-600",
  PendingTraining: "bg-gray-300", PendingAssessment: "bg-blue-300", PendingApproval: "bg-blue-400",
  Failed: "bg-red-400", NotRequired: "bg-gray-100",
};

export default function CompetencyMatrixPage() {
  const t = useT();
  const { language } = useLanguage();
  const [dept, setDept] = useState<string>("");
  const [search, setSearch] = useState("");

  const { data } = useQuery<any>({ queryKey: ["matrix"], queryFn: () => apiGet("/api/competency-matrix") });
  const { data: lookups } = useQuery<any>({ queryKey: ["lookups"], queryFn: () => apiGet("/api/lookups/all") });

  const filtered = useMemo(() => {
    if (!data) return null;
    let emps = data.employees;
    if (dept) emps = emps.filter((e: any) => String(e.departmentId) === dept);
    if (search) emps = emps.filter((e: any) => (e.employeeName + e.employeeNameAr + e.employeeNumber).toLowerCase().includes(search.toLowerCase()));
    return { ...data, employees: emps };
  }, [data, dept, search]);

  const exportCsv = () => {
    if (!data) return;
    const cols = data.skills.map((s: any) => language === "ar" ? s.ar : s.en);
    const headers = ["Employee #", "Name", ...cols].join(",");
    const lines = data.employees.map((e: any) =>
      [e.employeeNumber, `"${e.employeeName}"`, ...data.skills.map((s: any) => e.skills[s.id]?.status ?? "")].join(",")
    );
    const blob = new Blob([headers + "\n" + lines.join("\n")], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = "competency-matrix.csv"; a.click();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h1 className="text-3xl font-bold">{t("matrix.title")}</h1>
          <p className="text-sm text-muted-foreground">{t("matrix.subtitle")}</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => window.print()}><Printer className="w-4 h-4 me-1" />{t("matrix.print")}</Button>
          <Button variant="outline" onClick={exportCsv} data-testid="btn-export-csv"><FileSpreadsheet className="w-4 h-4 me-1" />{t("matrix.exportExcel")}</Button>
        </div>
      </div>

      <Card>
        <CardContent className="p-4 flex flex-wrap gap-3 items-end">
          <div className="flex-1 min-w-48"><label className="text-sm">Search</label><Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Employee…" /></div>
          <div className="min-w-48">
            <label className="text-sm">{t("video.field.dept")}</label>
            <select className="w-full h-9 border rounded px-2 bg-background" value={dept} onChange={(e) => setDept(e.target.value)} data-testid="filter-dept">
              <option value="">All</option>
              {lookups?.departments?.map((d: any) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0 overflow-x-auto">
          <table className="text-xs min-w-full">
            <thead className="bg-muted">
              <tr>
                <th className="p-2 text-start sticky start-0 bg-muted z-10 min-w-48">{t("compliance.employee")}</th>
                {data?.skills.map((s: any) => (
                  <th key={s.id} className="p-2 text-start min-w-32 align-bottom" title={language === "ar" ? s.ar : s.en}>
                    <div className="truncate max-w-32">{language === "ar" ? s.ar : s.en}</div>
                    <div className="text-[10px] text-muted-foreground">{s.riskLevel}</div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered?.employees.map((e: any) => (
                <tr key={e.employeeId} className="border-t hover:bg-accent/30" data-testid={`matrix-row-${e.employeeId}`}>
                  <td className="p-2 sticky start-0 bg-card z-10 font-medium">
                    {language === "ar" ? e.employeeNameAr : e.employeeName}
                    <div className="text-[10px] text-muted-foreground">{e.employeeNumber}</div>
                  </td>
                  {data.skills.map((s: any) => {
                    const c = e.skills[s.id];
                    return (
                      <td key={s.id} className="p-2">
                        <span className={`inline-block w-full px-2 py-1 rounded text-white text-[10px] text-center ${STATUS_COLORS[c?.status] ?? "bg-gray-200 text-black"}`} title={c?.expiresAt ? `Expires ${c.expiresAt}` : ""}>
                          {c?.status === "NotRequired" ? "—" : (c?.status ?? "—")}
                        </span>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>

      <div className="flex flex-wrap gap-2 text-xs">
        {Object.entries(STATUS_COLORS).map(([k, c]) => (
          <span key={k} className="flex items-center gap-1"><span className={`inline-block w-3 h-3 rounded ${c}`} /> {k}</span>
        ))}
      </div>
    </div>
  );
}
