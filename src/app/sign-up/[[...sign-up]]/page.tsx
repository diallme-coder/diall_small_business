import type { Metadata } from "next";
import { SignUp } from "@clerk/nextjs";
import { AuthPanel } from "@/components/shell/AuthPanel";

export const metadata: Metadata = { title: "Create an account" };

export default function SignUpPage() {
  return (
    <AuthPanel>
      <SignUp path="/sign-up" signInUrl="/sign-in" fallbackRedirectUrl="/dashboard" />
    </AuthPanel>
  );
}
