import "server-only";
import { PrismaClient } from "@prisma/client";

/**
 * Supabase's transaction pooler (port 6543) doesn't support prepared statements, so Prisma needs
 * pgbouncer=true. The Vercel integration's POSTGRES_PRISMA_URL doesn't always include it.
 */
export function prismaSafeUrl(url: string | undefined): string | undefined {
  if (!url) return url;
  try {
    const parsed = new URL(url);
    if (parsed.port === "6543" && !parsed.searchParams.has("pgbouncer")) {
      parsed.searchParams.set("pgbouncer", "true");
      if (!parsed.searchParams.has("connection_limit")) parsed.searchParams.set("connection_limit", "1");
    }
    return parsed.toString();
  } catch {
    return url;
  }
}

// Reuse one client across hot reloads in development.
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const db =
  globalForPrisma.prisma ?? new PrismaClient({ datasourceUrl: prismaSafeUrl(process.env.POSTGRES_PRISMA_URL) });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;
