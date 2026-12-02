'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';

import { AuthShell } from '@/components/auth-shell';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input, Select } from '@/components/ui/input';
import { sanitizeRedirectPath } from '@/lib/utils';

const VALID_ROLES = ['CUSTOMER', 'PRO', 'INSPECTOR'] as const;

function SignupForm() {
  const searchParams = useSearchParams();
  const redirectTo = sanitizeRedirectPath(searchParams.get('redirect'));
  const loginHref = redirectTo ? `/login?redirect=${encodeURIComponent(redirectTo)}` : '/login';
  const roleParam = searchParams.get('role');
  const initialRole = (VALID_ROLES as readonly string[]).includes(roleParam ?? '')
    ? (roleParam as (typeof VALID_ROLES)[number])
    : 'CUSTOMER';
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'CUSTOMER' | 'PRO' | 'INSPECTOR'>(initialRole);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [registered, setRegistered] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const res = await fetch('/api/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, email, password, role, redirect: redirectTo }),
    });
    setLoading(false);

    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error?.formErrors?.join(', ') || data.error || 'Something went wrong.');
      return;
    }

    setRegistered(true);
  }

  if (registered) {
    return (
      <AuthShell>
        <Card className="w-full max-w-md">
          <CardContent className="p-8">
            <h1 className="mb-3 text-2xl font-bold text-gray-900">Check your email</h1>
            <p className="text-sm text-gray-600">
              We sent a verification link to <strong>{email}</strong>. Click it to activate your account, then log
              in.
            </p>
            <p className="mt-4 text-sm text-gray-600">
              <Link href={loginHref} className="font-medium text-brand-600 hover:underline">
                Go to log in
              </Link>
            </p>
          </CardContent>
        </Card>
      </AuthShell>
    );
  }

  return (
    <AuthShell>
      <Card className="w-full max-w-md">
        <CardContent className="p-8">
          <h1 className="mb-6 text-2xl font-bold text-gray-900">Create your account</h1>
          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <div>
              <label htmlFor="signup-role" className="mb-1 block text-sm font-medium text-gray-700">
                I am a
              </label>
              <Select
                id="signup-role"
                value={role}
                onChange={(e) => setRole(e.target.value as 'CUSTOMER' | 'PRO' | 'INSPECTOR')}
              >
                <option value="CUSTOMER">Customer looking for a repair</option>
                <option value="PRO">Repair pro offering services</option>
                <option value="INSPECTOR">Home inspector or inspection company</option>
              </Select>
            </div>
            <div>
              <label htmlFor="signup-name" className="mb-1 block text-sm font-medium text-gray-700">
                Full name
              </label>
              <Input id="signup-name" required value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div>
              <label htmlFor="signup-email" className="mb-1 block text-sm font-medium text-gray-700">
                Email
              </label>
              <Input id="signup-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <div>
              <label htmlFor="signup-password" className="mb-1 block text-sm font-medium text-gray-700">
                Password
              </label>
              <Input
                id="signup-password"
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            {error && <p className="text-sm text-red-600">{error}</p>}
            <Button type="submit" disabled={loading}>
              {loading ? 'Creating account…' : 'Sign up'}
            </Button>
          </form>
          <p className="mt-4 text-sm text-gray-600">
            Already have an account?{' '}
            <Link href={loginHref} className="font-medium text-brand-600 hover:underline">
              Log in
            </Link>
          </p>
          <p className="mt-3 text-xs text-gray-500">
            By creating an account, you agree to our{' '}
            <Link href="/terms" className="underline hover:text-gray-600">
              Terms of Service
            </Link>{' '}
            and{' '}
            <Link href="/privacy" className="underline hover:text-gray-600">
              Privacy Policy
            </Link>
            .
          </p>
        </CardContent>
      </Card>
    </AuthShell>
  );
}

export default function SignupPage() {
  return (
    <Suspense fallback={null}>
      <SignupForm />
    </Suspense>
  );
}
