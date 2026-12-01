import type { Metadata } from "next";
import { SignIn } from "@clerk/nextjs";
import { AuthPanel } from "@/components/shell/AuthPanel";

export const metadata: Metadata = { title: "Sign in" };

export default function SignInPage() {
  return (
    <AuthPanel>
      <SignIn path="/sign-in" signUpUrl="/sign-up" fallbackRedirectUrl="/dashboard" />
    </AuthPanel>
  );
}
