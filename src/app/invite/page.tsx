'use client';

import Link from 'next/link';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input, Select } from '@/components/ui/input';

export default function InvitePage() {
  const [inviteeName, setInviteeName] = useState('');
  const [inviteeEmail, setInviteeEmail] = useState('');
  const [inviteePhone, setInviteePhone] = useState('');
  const [role, setRole] = useState<'CUSTOMER' | 'PRO' | 'INSPECTOR'>('PRO');
  const [inviterName, setInviterName] = useState('');
  const [inviterEmail, setInviterEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/invite', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ inviteeName, inviteeEmail, inviteePhone, role, inviterName, inviterEmail }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(typeof data.error === 'string' ? data.error : 'Could not send that invite.');
        return;
      }

      setSent(true);
    } catch {
      setError('Could not reach the server. Check your connection and try again.');
    } finally {
      setLoading(false);
    }
  }

  function sendAnother() {
    setSent(false);
    setInviteeName('');
    setInviteeEmail('');
    setInviteePhone('');
  }

  return (
    <div className="mx-auto max-w-xl px-4 py-16">
      <h1 className="mb-2 text-2xl font-bold text-gray-900">Invite someone to Repair Bee</h1>
      <p className="mb-6 text-gray-600">
        Know a real estate professional, a contractor, or a home inspector who&apos;d be a good fit? Send them an
        invite — no account needed to do it.
      </p>

      <Card>
        <CardContent>
          {sent ? (
            <div className="flex flex-col gap-4">
              <p className="text-gray-900">
                <strong>Invite sent!</strong> We emailed {inviteeName || 'them'} a link to join.
              </p>
              <div className="flex gap-3">
                <Button onClick={sendAnother}>Invite someone else</Button>
                <Link href="/">
                  <Button variant="outline">Back to home</Button>
                </Link>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <div>
                <label htmlFor="invite-role" className="mb-1 block text-sm font-medium text-gray-700">
                  Who are you inviting?
                </label>
                <Select
                  id="invite-role"
                  value={role}
                  onChange={(e) => setRole(e.target.value as 'CUSTOMER' | 'PRO' | 'INSPECTOR')}
                >
                  <option value="PRO">A contractor / repair pro</option>
                  <option value="CUSTOMER">A real estate professional or homeowner</option>
                  <option value="INSPECTOR">A home inspector or inspection company</option>
                </Select>
              </div>
              <div>
                <label htmlFor="invitee-name" className="mb-1 block text-sm font-medium text-gray-700">
                  Their name
                </label>
                <Input id="invitee-name" required value={inviteeName} onChange={(e) => setInviteeName(e.target.value)} />
              </div>
              <div>
                <label htmlFor="invitee-email" className="mb-1 block text-sm font-medium text-gray-700">
                  Their email
                </label>
                <Input
                  id="invitee-email"
                  type="email"
                  required
                  value={inviteeEmail}
                  onChange={(e) => setInviteeEmail(e.target.value)}
                />
              </div>
              <div>
                <label htmlFor="invitee-phone" className="mb-1 block text-sm font-medium text-gray-700">
                  Their phone (optional)
                </label>
                <Input id="invitee-phone" type="tel" value={inviteePhone} onChange={(e) => setInviteePhone(e.target.value)} />
              </div>
              <hr className="border-gray-200" />
              <div>
                <label htmlFor="inviter-name" className="mb-1 block text-sm font-medium text-gray-700">
                  Your name (optional)
                </label>
                <Input id="inviter-name" value={inviterName} onChange={(e) => setInviterName(e.target.value)} />
                <p className="mt-1 text-xs text-gray-500">
                  Shown in the invite email, e.g. &quot;Jordan invited you to join Repair Bee.&quot;
                </p>
              </div>
              <div>
                <label htmlFor="inviter-email" className="mb-1 block text-sm font-medium text-gray-700">
                  Your email (optional)
                </label>
                <Input id="inviter-email" type="email" value={inviterEmail} onChange={(e) => setInviterEmail(e.target.value)} />
              </div>
              {error && <p className="text-sm text-red-600">{error}</p>}
              <Button type="submit" disabled={loading || !inviteeName.trim() || !inviteeEmail.trim()}>
                {loading ? 'Sending…' : 'Send invite'}
              </Button>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
