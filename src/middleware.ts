import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";

// Sign-in is required for the customer dashboard, the admin area and their APIs.
// Role checks (staff/admin) happen on the server in each page and action via requireStaff().
const isProtected = createRouteMatcher(["/dashboard(.*)", "/admin(.*)", "/api/documents(.*)", "/api/receipts(.*)", "/api/checkout(.*)", "/api/labels(.*)", "/staff-mfa"]);

export default clerkMiddleware(
  async (auth, req) => {
    if (isProtected(req)) await auth.protect();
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
