import Link from "next/link";
import { Show, UserButton } from "@clerk/nextjs";
import { buttonClass } from "@/components/ui";

export function AuthLinks() {
  return (
    <>
      <Show when="signed-out">
        <Link href="/sign-in" className={buttonClass("ghost", "md")}>
          Sign in
        </Link>
      </Show>
      <Show when="signed-in">
        <Link href="/dashboard" className={buttonClass("ghost", "md")}>
          Dashboard
        </Link>
        <UserButton />
      </Show>
    </>
  );
}
