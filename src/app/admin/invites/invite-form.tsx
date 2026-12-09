'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/input';

export function AdminInviteForm({ inviterName, inviterEmail }: { inviterName: string; inviterEmail: string }) {
  const router = useRouter();
  const [inviteeName, setInviteeName] = useState('');
  const [inviteeEmail, setInviteeEmail] = useState('');
  const [inviteePhone, setInviteePhone] = useState('');
  const [role, setRole] = useState<'CUSTOMER' | 'PRO' | 'INSPECTOR'>('PRO');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const res = await fetch('/api/invite', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ inviteeName, inviteeEmail, inviteePhone, role, inviterName, inviterEmail }),
    });

    setLoading(false);

    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(typeof data.error === 'string' ? data.error : 'Could not send that invite.');
      return;
    }

    setInviteeName('');
    setInviteeEmail('');
    setInviteePhone('');
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="admin-invite-role" className="mb-1 block text-sm font-medium text-gray-700">
            Who are you inviting?
          </label>
          <Select
            id="admin-invite-role"
            value={role}
            onChange={(e) => setRole(e.target.value as 'CUSTOMER' | 'PRO' | 'INSPECTOR')}
          >
            <option value="PRO">A contractor / repair pro</option>
            <option value="CUSTOMER">A real estate professional or homeowner</option>
            <option value="INSPECTOR">A home inspector or inspection company</option>
          </Select>
        </div>
        <div>
          <label htmlFor="admin-invite-name" className="mb-1 block text-sm font-medium text-gray-700">
            Their name
          </label>
          <Input id="admin-invite-name" required value={inviteeName} onChange={(e) => setInviteeName(e.target.value)} />
        </div>
        <div>
          <label htmlFor="admin-invite-email" className="mb-1 block text-sm font-medium text-gray-700">
            Their email
          </label>
          <Input
            id="admin-invite-email"
            type="email"
            required
            value={inviteeEmail}
            onChange={(e) => setInviteeEmail(e.target.value)}
          />
        </div>
        <div>
          <label htmlFor="admin-invite-phone" className="mb-1 block text-sm font-medium text-gray-700">
            Their phone (optional)
          </label>
          <Input id="admin-invite-phone" type="tel" value={inviteePhone} onChange={(e) => setInviteePhone(e.target.value)} />
        </div>
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <Button type="submit" disabled={loading || !inviteeName.trim() || !inviteeEmail.trim()} className="w-fit">
        {loading ? 'Sending…' : 'Send invite'}
      </Button>
    </form>
  );
}
