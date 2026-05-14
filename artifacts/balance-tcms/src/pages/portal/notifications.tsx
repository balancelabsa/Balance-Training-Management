import React from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Bell } from "lucide-react";
import { useT, useLanguage } from "@/lib/i18n";

async function api(url: string, opts: RequestInit = {}) {
  const res = await fetch(url, { credentials: "include", ...opts });
  if (!res.ok) throw new Error(await res.text());
  return res.status === 204 ? null : res.json();
}

export default function PortalNotifications() {
  const t = useT();
  const { language } = useLanguage();
  const qc = useQueryClient();
  const { data: items = [] } = useQuery<any[]>({
    queryKey: ["portal-notifications"],
    queryFn: () => api("/api/notifications"),
  });
  const markRead = useMutation({
    mutationFn: (id: number) => api(`/api/notifications/${id}/read`, { method: "PATCH" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["portal-notifications"] }),
  });
  const fmt = (d: string) => new Date(d).toLocaleString(language === "ar" ? "ar-SA" : "en-GB");

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold flex items-center gap-2"><Bell className="w-6 h-6" /> {t("portal.notifications.title")}</h1>
      {items.length === 0 ? (
        <Card><CardContent className="p-8 text-center text-muted-foreground">{t("portal.notifications.empty")}</CardContent></Card>
      ) : (
        <div className="space-y-2">
          {items.map((n) => (
            <Card key={n.id} className={n.read ? "opacity-60" : ""}>
              <CardContent className="p-4 flex items-start justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-medium">{n.title}</span>
                    {!n.read && <Badge variant="default">{t("portal.notifications.new")}</Badge>}
                  </div>
                  <p className="text-sm text-muted-foreground mt-1 break-words">{n.body}</p>
                  <div className="text-xs text-muted-foreground mt-2">{fmt(n.createdAt)}</div>
                </div>
                {!n.read && (
                  <Button size="sm" variant="outline" onClick={() => markRead.mutate(n.id)} disabled={markRead.isPending}>
                    {t("portal.notifications.markRead")}
                  </Button>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
