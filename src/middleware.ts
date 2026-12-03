import { clerkMiddleware } from "@clerk/nextjs/server";
import { isProtectedPath } from "@/lib/route-access";

// Sign-in is required for the customer dashboard, the admin area and their APIs; the list, and the public
// API routes that guard themselves, live in src/lib/route-access.ts. Role checks (staff/admin) happen on
// the server in each page and action via requireStaff().
export default clerkMiddleware(
  async (auth, req) => {
    if (isProtectedPath(req.nextUrl.pathname)) await auth.protect();
  },
  // Our own sign-in pages, so no NEXT_PUBLIC_CLERK_SIGN_IN_URL variable is needed.
  { signInUrl: "/sign-in", signUpUrl: "/sign-up" },
);

export const config = {
  matcher: [
    // Skip Next.js internals and static files.
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
