import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiGet } from "@/lib/api";
import { useT } from "@/lib/i18n";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { AlertTriangle, AlertCircle, AlertOctagon, Info } from "lucide-react";

const RISK_COLORS: Record<string, string> = {
  Critical: "bg-red-600 text-white",
  High: "bg-orange-500 text-white",
  Medium: "bg-yellow-500 text-black",
  Low: "bg-blue-400 text-white",
};
const RISK_ICONS: Record<string, any> = {
  Critical: AlertOctagon, High: AlertCircle, Medium: AlertTriangle, Low: Info,
};

export default function GapAnalysisPage() {
  const t = useT();
  const [risk, setRisk] = useState<string>("");
  const { data } = useQuery<any>({ queryKey: ["gaps"], queryFn: () => apiGet("/api/gap-analysis") });

  const filtered = data?.gaps?.filter((g: any) => !risk || g.riskLevel === risk) ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">{t("gap.title")}</h1>
        <p className="text-sm text-muted-foreground">{t("gap.subtitle")}</p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        {[
          { k: "total", label: "Total Gaps", color: "bg-gray-700" },
          { k: "critical", label: t("gap.critical"), color: "bg-red-600" },
          { k: "high", label: t("gap.high"), color: "bg-orange-500" },
          { k: "medium", label: t("gap.medium"), color: "bg-yellow-500" },
          { k: "low", label: t("gap.low"), color: "bg-blue-400" },
        ].map((s) => (
          <Card key={s.k} className="cursor-pointer hover:shadow" onClick={() => setRisk(s.k === "total" ? "" : s.label)} data-testid={`tile-${s.k}`}>
            <CardContent className="p-4">
              <div className={`inline-block w-2 h-2 rounded-full ${s.color} me-2`} />
              <span className="text-xs text-muted-foreground">{s.label}</span>
              <div className="text-3xl font-bold">{data?.summary?.[s.k] ?? 0}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardContent className="p-0">
          {filtered.length === 0 ? (
            <div className="p-12 text-center text-muted-foreground">{t("gap.empty")}</div>
          ) : (
            <table className="w-full text-sm">
              <thead className="bg-muted">
                <tr>
                  <th className="p-3 text-start">{t("gap.risk")}</th>
                  <th className="p-3 text-start">{t("compliance.employee")}</th>
                  <th className="p-3 text-start">{t("gap.gap")}</th>
                  <th className="p-3 text-start">{t("gap.recommendation")}</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((g: any) => {
                  const Icon = RISK_ICONS[g.riskLevel];
                  return (
                    <tr key={g.id} className="border-t" data-testid={`gap-${g.id}`}>
                      <td className="p-3"><Badge className={RISK_COLORS[g.riskLevel]}><Icon className="w-3 h-3 me-1 inline" />{g.riskLevel}</Badge></td>
                      <td className="p-3 font-medium">{g.employeeName}</td>
                      <td className="p-3"><div className="font-medium text-xs uppercase tracking-wide text-muted-foreground">{g.kind}</div>{g.detail}</td>
                      <td className="p-3 text-muted-foreground">{g.recommendation}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
