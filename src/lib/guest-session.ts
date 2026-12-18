import { cookies } from 'next/headers';
import { encode } from 'next-auth/jwt';
import type { User } from '@prisma/client';

// Matches next-auth's own default JWT session lifetime (see
// DEFAULT_MAX_AGE in node_modules/next-auth/jwt/index.js), so a guest
// auto-logged-in here gets the same session length as anyone who signs in
// the normal way.
const SESSION_MAX_AGE_SECONDS = 30 * 24 * 60 * 60;

// Logs a user into THIS request's browser by constructing and setting
// next-auth's own session cookie directly, bypassing the credentials
// provider entirely — there's no password to check, and the account may
// not even have emailVerified set yet. Used only right after
// findOrCreateCustomerAccount has resolved (or just created) the account
// ourselves in this same request (see api/guest-session): we've already
// established who this is by email, same trust boundary as the existing
// email-claim-link flow elsewhere, just skipping the round trip through
// their inbox so a signed-out visitor can continue through a multi-step
// flow (upload -> review -> submit) in one sitting instead of stalling out
// partway through at a login wall.
export async function establishGuestSession(user: Pick<User, 'id' | 'name' | 'email' | 'role'>) {
  const secret = process.env.NEXTAUTH_SECRET;
  if (!secret) throw new Error('NEXTAUTH_SECRET is not set.');

  // Mirrors next-auth's own precedence exactly (see detectOrigin in
  // node_modules/next-auth/src/utils/detect-origin.ts): an explicitly
  // configured NEXTAUTH_URL always wins, even on Vercel — it is NOT just
  // one more signal to OR in. Getting this wrong would set the cookie
  // under the wrong name (__Secure-prefixed or not) from what next-auth's
  // own session endpoint looks for, silently breaking the auto-login.
  const nextAuthUrl = process.env.NEXTAUTH_URL;
  const useSecureCookie = nextAuthUrl
    ? nextAuthUrl.startsWith('https://')
    : !!(process.env.VERCEL ?? process.env.AUTH_TRUST_HOST);
  const cookieName = useSecureCookie ? '__Secure-next-auth.session-token' : 'next-auth.session-token';

  const token = await encode({
    token: { sub: user.id, id: user.id, role: user.role, name: user.name, email: user.email, picture: null },
    secret,
    maxAge: SESSION_MAX_AGE_SECONDS,
  });

  const cookieStore = await cookies();
  cookieStore.set(cookieName, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: useSecureCookie,
    path: '/',
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
}
