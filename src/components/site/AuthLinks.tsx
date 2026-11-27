import Link from "next/link";
import { SignedIn, SignedOut, UserButton } from "@clerk/nextjs";
import { buttonClass } from "@/components/ui";

export function AuthLinks() {
  return (
    <>
      <SignedOut>
        <Link href="/sign-in" className={buttonClass("ghost", "md")}>
          Sign in
        </Link>
      </SignedOut>
      <SignedIn>
        <Link href="/dashboard" className={buttonClass("ghost", "md")}>
          Dashboard
        </Link>
        <UserButton />
      </SignedIn>
    </>
  );
}
