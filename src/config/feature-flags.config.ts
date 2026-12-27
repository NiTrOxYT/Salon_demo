/**
 * Central feature toggles for phased SaaS rollout.
 * WhatsApp messaging is intentionally excluded from the current scope.
 */
export const FEATURE_FLAGS = {
  onlinePayments: false,
  emailNotifications: false,
  inAppNotifications: true,
  publicBookingPortal: false,
  membershipsAndLoyalty: false,
  multiBranchSwitcher: false,
} as const;
