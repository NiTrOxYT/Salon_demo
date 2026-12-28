import type { Metadata } from "next";
import { requireSession } from "@/lib/auth/session";
import { hasPermission } from "@/lib/permissions/check-permission";
import { getSalonSettings, SettingsForm } from "@/features/settings";
import { Card } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Salon Settings",
};

export default async function SettingsPage() {
  const session = await requireSession();
  const canManage = hasPermission(session.role, "settings:manage");
  const { salon, branch, settings } = await getSalonSettings(session.salonId);

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="font-serif text-3xl sm:text-4xl font-medium tracking-[-0.02em] text-deep-espresso leading-tight">
          Salon Settings
        </h1>
        <p className="mt-1 text-xs text-muted-coffee">
          Manage your salon identity, flagship branch details, tax rates, and
          invoice defaults.
        </p>
      </div>

      {!salon ? (
        <Card className="p-6 text-sm text-muted-coffee">
          Salon record could not be loaded. Confirm your user is linked in{" "}
          <code className="font-mono text-xs">public.salon_members</code>.
        </Card>
      ) : (
        <SettingsForm
          canManage={canManage}
          salon={salon}
          branch={branch}
          settings={settings}
        />
      )}
    </div>
  );
}
