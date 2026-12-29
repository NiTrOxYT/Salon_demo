import { DotMatrixBackdrop } from "@/components/ui/modern-login-signup";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <main className="relative min-h-dvh w-full flex items-center justify-center overflow-hidden bg-[#0E0B09] text-warm-white px-4 py-10">
      <DotMatrixBackdrop />
      <div className="relative z-[2] w-full max-w-[404px]">{children}</div>
    </main>
  );
}
