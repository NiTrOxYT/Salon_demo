import type { Metadata } from "next";
import Link from "next/link";
import { Bell, CheckCheck } from "lucide-react";
import { requireSession } from "@/lib/auth/session";
import { formatShortDate, formatShortTime } from "@/lib/formatting/dates";
import { listNotifications } from "@/features/notifications/services/notification.service";
import { markAllNotificationsReadAction } from "@/features/notifications/actions/notification.actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/shared/EmptyState";

export const metadata: Metadata = {
  title: "Notifications",
};

export default async function NotificationsPage() {
  const session = await requireSession();
  const items = await listNotifications(session.salonId, session.userId);
  const unread = items.filter((n) => !n.read_at).length;

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-caramel">
            In-App Alerts
          </p>
          <h1 className="mt-1 font-serif text-3xl sm:text-4xl font-semibold text-deep-espresso">
            Notifications
          </h1>
          <p className="mt-1 text-xs text-muted-coffee">
            Online bookings and system alerts. Email notifications can be wired
            via the provider-independent email interface; WhatsApp is excluded.
          </p>
        </div>

        {unread > 0 ? (
          <form action={markAllNotificationsReadAction}>
            <Button type="submit" size="sm" variant="outline">
              <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Mark all read ({unread})
            </Button>
          </form>
        ) : null}
      </div>

      {items.length === 0 ? (
        <Card className="p-6">
          <EmptyState
            icon={Bell}
            title="All caught up"
            description="New public online bookings and operational alerts will appear here automatically."
          />
        </Card>
      ) : (
        <div className="space-y-2.5">
          {items.map((n) => (
            <Card
              key={n.id}
              className={`p-4 flex items-start justify-between gap-3 ${
                n.read_at ? "opacity-75" : "border-caramel/40"
              }`}
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <p className="text-sm font-semibold text-deep-espresso">
                    {n.title}
                  </p>
                  {!n.read_at ? <Badge variant="caramel">New</Badge> : null}
                </div>
                <p className="text-xs text-muted-coffee">{n.body}</p>
                <p className="text-[10px] text-muted-coffee/80">
                  {formatShortDate(n.created_at)} · {formatShortTime(n.created_at)}
                </p>
              </div>
              {n.link_path ? (
                <Button asChild size="sm" variant="outline">
                  <Link href={n.link_path}>Open</Link>
                </Button>
              ) : null}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
