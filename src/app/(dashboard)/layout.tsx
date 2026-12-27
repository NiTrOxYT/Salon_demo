import { requireSession } from "@/lib/auth/session";
import { DashboardShell } from "@/components/layout/DashboardShell";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await requireSession();
  return <DashboardShell session={session}>{children}</DashboardShell>;
}
