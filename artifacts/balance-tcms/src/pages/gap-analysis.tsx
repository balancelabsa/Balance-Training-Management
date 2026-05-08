import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiGet } from "@/lib/api";
import { useT, useLanguage } from "@/lib/i18n";
import { useGapLabel, useRiskLabel } from "@/lib/translations";
import { pickName } from "@/lib/display";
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
  const { language } = useLanguage();
  const riskLabel = useRiskLabel();
  const gap = useGapLabel();
  const [risk, setRisk] = useState<string>("");
  const { data } = useQuery<any>({ queryKey: ["gaps"], queryFn: () => apiGet("/api/gap-analysis") });

  const filtered = data?.gaps?.filter((g: any) => !risk || g.riskLevel === risk) ?? [];

  const tiles = [
    { k: "total", label: t("gap.totalGaps"), color: "bg-gray-700", riskKey: "" },
    { k: "critical", label: t("risk.critical"), color: "bg-red-600", riskKey: "Critical" },
    { k: "high", label: t("risk.high"), color: "bg-orange-500", riskKey: "High" },
    { k: "medium", label: t("risk.medium"), color: "bg-yellow-500", riskKey: "Medium" },
    { k: "low", label: t("risk.low"), color: "bg-blue-400", riskKey: "Low" },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">{t("gap.title")}</h1>
        <p className="text-sm text-muted-foreground">{t("gap.subtitle")}</p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        {tiles.map((s) => (
          <Card key={s.k} className="cursor-pointer hover:shadow" onClick={() => setRisk(s.riskKey)} data-testid={`tile-${s.k}`}>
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
                  <th className="p-3 text-start">{t("gap.col.plan")}</th>
                  <th className="p-3 text-start">{t("gap.gap")}</th>
                  <th className="p-3 text-start">{t("gap.recommendation")}</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((g: any) => {
                  const Icon = RISK_ICONS[g.riskLevel];
                  return (
                    <tr key={g.id} className="border-t" data-testid={`gap-${g.id}`}>
                      <td className="p-3"><Badge className={RISK_COLORS[g.riskLevel]}><Icon className="w-3 h-3 me-1 inline" />{riskLabel(g.riskLevel)}</Badge></td>
                      <td className="p-3 font-medium">{pickName(g.employeeName, g.employeeNameAr, language)}</td>
                      <td className="p-3 text-muted-foreground">{pickName(g.planName, g.planNameAr, language)}</td>
                      <td className="p-3"><div className="font-medium text-xs tracking-wide text-muted-foreground">{gap.kind(g.kind)}</div>{gap.detail(g)}</td>
                      <td className="p-3 text-muted-foreground">{gap.recommendation(g)}</td>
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
