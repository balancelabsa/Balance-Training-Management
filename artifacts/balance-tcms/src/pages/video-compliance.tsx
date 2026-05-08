import React, { useState, useMemo } from "react";
import {
  useListVideoCompliance,
  useGetVideoDashboardStats,
  useListDepartments,
  useListBranches,
  useListTrainingVideos,
  useRemindVideoAssignment,
  useExtendVideoAssignmentDue,
  useReassignVideoAssignment,
  getListVideoComplianceQueryKey,
  getGetVideoDashboardStatsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { PageHeader } from "@/components/PageHeader";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Bell, CalendarPlus, RefreshCw } from "lucide-react";
import { useT, useLanguage } from "@/lib/i18n";
import { useStatusLabel } from "@/lib/translations";
import { pickName } from "@/lib/display";
import { useToast } from "@/hooks/use-toast";

function useRowStatus() {
  const t = useT();
  return (r: any) => {
    if (r.finalStatus === "Completed") return <Badge className="bg-emerald-600">{t("status.passed")}</Badge>;
    if (r.examStatus === "Failed") return <Badge variant="destructive">{t("status.failed")}</Badge>;
    if (r.viewStatus === "NotStarted") return <Badge variant="outline">{t("status.notStarted")}</Badge>;
    if (r.examStatus === "NotAttempted") return <Badge variant="secondary">{t("status.openedNoExam")}</Badge>;
    return <Badge variant="secondary">{t("status.inProgress")}</Badge>;
  };
}

export default function VideoCompliance() {
  const t = useT();
  const { language } = useLanguage();
  const statusLabel = useStatusLabel();
  const rowStatus = useRowStatus();
  const { toast } = useToast();
  const qc = useQueryClient();

  const [departmentId, setDepartmentId] = useState("all");
  const [branchId, setBranchId] = useState("all");
  const [videoId, setVideoId] = useState("all");
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");

  const params = {
    ...(departmentId !== "all" ? { departmentId: Number(departmentId) } : {}),
    ...(branchId !== "all" ? { branchId: Number(branchId) } : {}),
    ...(videoId !== "all" ? { videoId: Number(videoId) } : {}),
    ...(filter !== "all" ? { filter } : {}),
  };

  const { data: rows } = useListVideoCompliance(params);
  const { data: stats } = useGetVideoDashboardStats();
  const { data: departments } = useListDepartments();
  const { data: branches } = useListBranches();
  const { data: videos } = useListTrainingVideos();

  const invalidateAll = () => {
    qc.invalidateQueries({ queryKey: getListVideoComplianceQueryKey() });
    qc.invalidateQueries({ queryKey: getGetVideoDashboardStatsQueryKey() });
  };
  const remindMut = useRemindVideoAssignment({ mutation: { onSuccess: () => { invalidateAll(); toast({ title: t("compliance.reminderSent") }); } } });
  const extendMut = useExtendVideoAssignmentDue({ mutation: { onSuccess: invalidateAll } });
  const reassignMut = useReassignVideoAssignment({ mutation: { onSuccess: () => { invalidateAll(); toast({ title: t("compliance.reassigned") }); } } });

  const filteredRows = useMemo(() => {
    if (!rows) return [];
    if (!search) return rows;
    const q = search.toLowerCase();
    return rows.filter((r) =>
      r.employeeName.toLowerCase().includes(q) ||
      (r.employeeNumber ?? "").toLowerCase().includes(q) ||
      (r.videoTitleEn ?? "").toLowerCase().includes(q),
    );
  }, [rows, search]);

  const onExtend = (id: number, current: string) => {
    const v = prompt(t("compliance.newDuePrompt"), current);
    if (v) extendMut.mutate({ id, data: { dueDate: v } });
  };

  return (
    <div className="space-y-6">
      <PageHeader titleKey="nav.videoCompliance" />

      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3">
          <StatTile label={t("compliance.published")} value={stats.publishedVideos} onClick={() => setFilter("all")} />
          <StatTile label={t("compliance.assigned")} value={stats.assigned} onClick={() => setFilter("all")} />
          <StatTile label={t("compliance.notStarted")} value={stats.notStarted} onClick={() => setFilter("notStarted")} />
          <StatTile label={t("compliance.openedNoExam")} value={stats.openedNoExam} onClick={() => setFilter("openedNoExam")} />
          <StatTile label={t("compliance.examsRemaining")} value={stats.examsRemaining} onClick={() => setFilter("examsRemaining")} />
          <StatTile label={t("compliance.overdue")} value={stats.overdue} accent="text-destructive" onClick={() => setFilter("overdue")} />
          <StatTile label={t("compliance.passRate")} value={`${stats.passRate}%`} accent="text-emerald-600" onClick={() => setFilter("passed")} />
        </div>
      )}

      <Card>
        <CardContent className="p-4 grid grid-cols-1 md:grid-cols-5 gap-3">
          <Input placeholder={t("compliance.search")} value={search} onChange={(e) => setSearch(e.target.value)} data-testid="input-search-compliance" />
          <Select value={departmentId} onValueChange={setDepartmentId}>
            <SelectTrigger><SelectValue placeholder={t("video.field.dept")} /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t("compliance.allDepts")}</SelectItem>
              {departments?.map((d) => <SelectItem key={d.id} value={String(d.id)}>{pickName(d.name, d.nameAr, language)}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={branchId} onValueChange={setBranchId}>
            <SelectTrigger><SelectValue placeholder={t("compliance.branch")} /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t("compliance.allBranches")}</SelectItem>
              {branches?.map((b) => <SelectItem key={b.id} value={String(b.id)}>{pickName(b.name, b.nameAr, language)}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={videoId} onValueChange={setVideoId}>
            <SelectTrigger><SelectValue placeholder={t("compliance.video")} /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t("compliance.allVideos")}</SelectItem>
              {videos?.map((v) => <SelectItem key={v.id} value={String(v.id)}>{pickName(v.titleEn, v.titleAr, language)}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={filter} onValueChange={setFilter}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t("compliance.allStatuses")}</SelectItem>
              <SelectItem value="notStarted">{t("compliance.notStarted")}</SelectItem>
              <SelectItem value="openedNoExam">{t("compliance.openedNoExam")}</SelectItem>
              <SelectItem value="examsRemaining">{t("compliance.examsRemaining")}</SelectItem>
              <SelectItem value="overdue">{t("compliance.overdue")}</SelectItem>
              <SelectItem value="passed">{t("status.passed")}</SelectItem>
              <SelectItem value="failed">{t("status.failed")}</SelectItem>
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      <div className="bg-card border rounded-lg overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("compliance.employee")}</TableHead>
              <TableHead>{t("compliance.dept")}</TableHead>
              <TableHead>{t("compliance.video")}</TableHead>
              <TableHead>{t("compliance.assigned")}</TableHead>
              <TableHead>{t("compliance.due")}</TableHead>
              <TableHead>{t("compliance.opens")}</TableHead>
              <TableHead>{t("compliance.attempts")}</TableHead>
              <TableHead>{t("compliance.score")}</TableHead>
              <TableHead>{t("compliance.status")}</TableHead>
              <TableHead className="text-end">{t("video.col.actions")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredRows.map((r) => (
              <TableRow key={r.id} data-testid={`row-compliance-${r.id}`}>
                <TableCell>
                  <div className="font-medium">{pickName((r as any).employeeName, (r as any).employeeNameAr, language)}</div>
                  <div className="text-xs text-muted-foreground">{r.employeeNumber}</div>
                </TableCell>
                <TableCell>{pickName(r.departmentName, (r as any).departmentNameAr, language) ?? "—"}</TableCell>
                <TableCell>{pickName((r as any).videoTitleEn, (r as any).videoTitleAr, language)}</TableCell>
                <TableCell>{r.assignedAt?.toString().slice(0, 10)}</TableCell>
                <TableCell>
                  {r.dueDate}
                  {(r.daysOverdue ?? 0) > 0 && <div className="text-xs text-destructive">{t("compliance.daysOverdue").replace("{{n}}", String(r.daysOverdue))}</div>}
                </TableCell>
                <TableCell>{r.openCount}</TableCell>
                <TableCell>{r.attemptsUsed}/{r.maxAttempts}</TableCell>
                <TableCell>{r.lastScore != null ? `${r.lastScore}%` : "—"}</TableCell>
                <TableCell>{rowStatus(r)}</TableCell>
                <TableCell className="text-end">
                  <div className="flex justify-end gap-1">
                    <Button size="icon" variant="ghost" title={t("compliance.remind")} onClick={() => remindMut.mutate({ id: r.id })} data-testid={`button-remind-${r.id}`}>
                      <Bell className="w-4 h-4" />
                    </Button>
                    <Button size="icon" variant="ghost" title={t("compliance.extend")} onClick={() => onExtend(r.id, r.dueDate)} data-testid={`button-extend-${r.id}`}>
                      <CalendarPlus className="w-4 h-4" />
                    </Button>
                    <Button size="icon" variant="ghost" title={t("compliance.reassign")} onClick={() => { if (confirm(t("compliance.reassignConfirm"))) reassignMut.mutate({ id: r.id }); }} data-testid={`button-reassign-${r.id}`}>
                      <RefreshCw className="w-4 h-4" />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
            {filteredRows.length === 0 && (
              <TableRow><TableCell colSpan={10} className="text-center text-muted-foreground p-8">{t("compliance.empty")}</TableCell></TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

function StatTile({ label, value, accent, onClick }: { label: string; value: any; accent?: string; onClick?: () => void }) {
  return (
    <button onClick={onClick} className="text-start bg-card border rounded-lg p-4 hover:border-primary transition-colors">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className={`text-2xl font-bold mt-1 ${accent ?? ""}`}>{value}</div>
    </button>
  );
}
