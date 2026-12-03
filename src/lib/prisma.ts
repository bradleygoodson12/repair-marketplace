import { Prisma, PrismaClient } from '@prisma/client';

// Neon's serverless Postgres suspends its compute after a period of
// inactivity and takes a moment to wake back up -- if a request lands in
// that exact window, Prisma can't open the connection at all and throws
// before ever reaching the database (PrismaClientInitializationError, or a
// PrismaClientKnownRequestError with code P1001). That's always a genuine
// transient blip, never a partially-applied write (the connection was never
// established, so nothing on the server side could have happened yet) --
// safe to retry automatically rather than let a real visitor's page load
// fail and an admin alert fire for something that resolves itself a moment
// later. Any other kind of error (a bad query, a constraint violation, a
// real multi-minute outage after these retries are exhausted) still
// surfaces and alerts exactly as before.
const CONNECTION_RETRY_DELAYS_MS = [300, 900];

function isConnectionError(error: unknown): boolean {
  if (error instanceof Prisma.PrismaClientInitializationError) return true;
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P1001') return true;
  return false;
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function withConnectionRetry(client: PrismaClient) {
  return client.$extends({
    name: 'retry-on-connection-error',
    query: {
      $allModels: {
        async $allOperations({ args, query }) {
          for (let attempt = 0; ; attempt++) {
            try {
              return await query(args);
            } catch (error) {
              if (!isConnectionError(error) || attempt >= CONNECTION_RETRY_DELAYS_MS.length) throw error;
              await sleep(CONNECTION_RETRY_DELAYS_MS[attempt]);
            }
          }
        },
      },
    },
  });
}

type PrismaWithRetry = ReturnType<typeof withConnectionRetry>;
const globalForPrisma = globalThis as unknown as { prisma?: PrismaWithRetry };

export const prisma: PrismaWithRetry =
  globalForPrisma.prisma ??
  withConnectionRetry(
    new PrismaClient({
      log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
    }),
  );

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma;
