import type { PrismaClient } from '@prisma/client';
import { PrismaAdapter } from '@next-auth/prisma-adapter';
import bcrypt from 'bcryptjs';
import type { NextAuthOptions } from 'next-auth';
import CredentialsProvider from 'next-auth/providers/credentials';

import { prisma } from '@/lib/prisma';
import { checkRateLimit, getClientIpFromHeaders } from '@/lib/rate-limit';

export const authOptions: NextAuthOptions = {
  // PrismaAdapter's types expect the base PrismaClient (with $on/$use), which
  // our connection-retry-wrapped client structurally lacks even though every
  // method it actually calls works identically at runtime -- a type-only
  // mismatch from extending the client, confined to this one call site.
  adapter: PrismaAdapter(prisma as unknown as PrismaClient),
  session: { strategy: 'jwt' },
  pages: {
    signIn: '/login',
  },
  providers: [
    CredentialsProvider({
      name: 'Credentials',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials, req) {
        if (!credentials?.email || !credentials?.password) return null;

        const normalizedEmail = credentials.email.toLowerCase();
        // Per-email alone only throttles attacks targeting ONE account; a
        // single IP trying many different stolen email/password pairs
        // (credential stuffing) would get a fresh budget per email and
        // never be slowed down. This per-IP cap closes that gap, mirroring
        // the dual IP+email pattern already used for forgot-password/
        // resend-verification.
        const ip = getClientIpFromHeaders(req.headers);
        const allowedByIp = await checkRateLimit(`login:ip:${ip}`, 20, 15 * 60 * 1000);
        if (!allowedByIp) return null;

        const allowed = await checkRateLimit(`login:${normalizedEmail}`, 10, 15 * 60 * 1000);
        if (!allowed) return null;

        const user = await prisma.user.findUnique({
          where: { email: normalizedEmail },
        });
        if (!user) return null;

        const valid = await bcrypt.compare(credentials.password, user.passwordHash);
        if (!valid) return null;
        // Past this point the password was correct, so throwing a specific
        // reason doesn't leak whether an email is registered — only a
        // correct-password attempt reaches here.
        if (user.suspended) throw new Error('ACCOUNT_SUSPENDED');
        if (!user.emailVerified) throw new Error('EMAIL_NOT_VERIFIED');

        return { id: user.id, name: user.name, email: user.email, role: user.role };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = (user as { role: string }).role;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id as string;
        session.user.role = token.role as string;
      }
      return session;
    },
  },
};
