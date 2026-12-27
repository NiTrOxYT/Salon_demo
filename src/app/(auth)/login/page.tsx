import type { Metadata } from "next";
import Link from "next/link";
import { isDatabaseConfigured } from "@/lib/db/pool";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = {
  title: "Sign In",
};

interface LoginPageProps {
  searchParams: Promise<{ next?: string; setup?: string }>;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const setupRequired = !isDatabaseConfigured() || params.setup === "required";

  return (
    <Card className="p-1 sm:p-2">
      <CardHeader className="pb-4">
        <CardTitle className="font-serif text-3xl font-semibold">
          Welcome back
        </CardTitle>
        <CardDescription className="text-sm">
          Sign in to your salon workspace with your assigned team account.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <LoginForm
          nextPath={params.next ?? "/dashboard"}
          setupRequired={setupRequired}
        />
        <p className="text-center text-xs text-muted-coffee">
          Looking for system setup details?{" "}
          <Link href="/" className="font-medium text-caramel hover:underline">
            Return to overview
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}
