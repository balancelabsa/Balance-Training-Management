import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiGet, apiPost } from "@/lib/api";
import { useT } from "@/lib/i18n";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Bell, CheckCheck } from "lucide-react";
import { Link } from "wouter";

export default function NotificationsPage() {
  const t = useT();
  const qc = useQueryClient();
  const { data: items = [] } = useQuery<any[]>({ queryKey: ["notifications"], queryFn: () => apiGet("/api/notifications") });
  const markAll = useMutation({
    mutationFn: () => apiPost("/api/notifications/mark-all-read"),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["notifications"] }),
  });

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold">{t("notif.title")}</h1>
        <Button variant="outline" onClick={() => markAll.mutate()} data-testid="btn-mark-all-read"><CheckCheck className="w-4 h-4 me-1" />{t("notif.markRead")}</Button>
      </div>
      {items.length === 0 ? (
        <Card><CardContent className="p-12 text-center text-muted-foreground">{t("notif.empty")}</CardContent></Card>
      ) : (
        <div className="space-y-2">
          {items.map((n) => (
            <Card key={n.id} className={n.read ? "opacity-60" : "border-primary"} data-testid={`notif-${n.id}`}>
              <CardContent className="p-4 flex items-start gap-3">
                <Bell className={`w-5 h-5 mt-0.5 ${n.read ? "text-muted-foreground" : "text-primary"}`} />
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <h3 className="font-semibold">{n.title}</h3>
                    {!n.read && <Badge>NEW</Badge>}
                  </div>
                  <p className="text-sm text-muted-foreground">{n.body}</p>
                  <p className="text-xs text-muted-foreground mt-1">{new Date(n.createdAt).toLocaleString()}</p>
                </div>
                {n.link && <Link href={n.link}><Button size="sm" variant="ghost">Open</Button></Link>}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
