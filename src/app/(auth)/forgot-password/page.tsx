import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ForgotPasswordForm } from "./ForgotPasswordForm";

export const metadata: Metadata = {
  title: "Reset Password",
};

export default function ForgotPasswordPage() {
  return (
    <Card className="p-1 sm:p-2">
      <CardHeader className="pb-4">
        <CardTitle className="font-serif text-3xl font-semibold">
          Reset password
        </CardTitle>
        <CardDescription className="text-sm">
          Enter your email address and we will send a secure password recovery
          link.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <ForgotPasswordForm />
        <p className="text-center text-xs text-muted-coffee">
          Remembered your password?{" "}
          <Link href="/login" className="font-medium text-caramel hover:underline">
            Back to sign in
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}
