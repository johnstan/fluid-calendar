import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

// Properly handle connection lifecycle
function createPrismaClient() {
  const client = new PrismaClient({
    log: ["error"],
    // Multi-step saves (schedules, settings, ...) run in a transaction.
    // Prisma's defaults (2s to start, 5s to finish) turned a short stall on
    // the database's disk into a failed save; allow up to a minute instead.
    transactionOptions: {
      maxWait: 10_000,
      timeout: 60_000,
    },
  });

  // Ensure connection is properly closed before process exits
  process.on("beforeExit", async () => {
    await client.$disconnect();
    console.log("[PrismaClient] Disconnected Prisma client before exit");
  });

  return client;
}

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
