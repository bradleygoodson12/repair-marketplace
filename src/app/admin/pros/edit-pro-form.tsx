'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { Input, Textarea } from '@/components/ui/input';

interface CategoryOption {
  id: string;
  name: string;
}

interface ProfileValues {
  businessName: string;
  bio: string;
  yearsExperience: number;
  hourlyRateCents: number | null;
  serviceZip: string;
  serviceRadiusMiles: number;
  categoryIds: string[];
  licenseNumber: string | null;
  isLicensed: boolean;
  isInsured: boolean;
}

export function EditProForm({
  proId,
  initialValues,
  categories,
}: {
  proId: string;
  initialValues: ProfileValues;
  categories: CategoryOption[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [businessName, setBusinessName] = useState(initialValues.businessName);
  const [bio, setBio] = useState(initialValues.bio);
  const [yearsExperience, setYearsExperience] = useState(initialValues.yearsExperience.toString());
  const [hourlyRate, setHourlyRate] = useState(
    initialValues.hourlyRateCents ? (initialValues.hourlyRateCents / 100).toString() : '',
  );
  const [serviceZip, setServiceZip] = useState(initialValues.serviceZip);
  const [serviceRadiusMiles, setServiceRadiusMiles] = useState(initialValues.serviceRadiusMiles.toString());
  const [categoryIds, setCategoryIds] = useState<string[]>(initialValues.categoryIds);
  const [licenseNumber, setLicenseNumber] = useState(initialValues.licenseNumber ?? '');
  const [isLicensed, setIsLicensed] = useState(initialValues.isLicensed);
  const [isInsured, setIsInsured] = useState(initialValues.isInsured);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  function toggleCategory(id: string) {
    setCategoryIds((prev) => (prev.includes(id) ? prev.filter((c) => c !== id) : [...prev, id]));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setNotice(null);

    const res = await fetch(`/api/admin/pros/${proId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        businessName,
        bio,
        yearsExperience: parseInt(yearsExperience || '0', 10),
        hourlyRateCents: hourlyRate ? Math.round(parseFloat(hourlyRate) * 100) : null,
        serviceZip,
        serviceRadiusMiles: parseInt(serviceRadiusMiles || '15', 10),
        categoryIds,
        licenseNumber: licenseNumber.trim() || null,
        isLicensed,
        isInsured,
      }),
    });
    const data = await res.json().catch(() => ({}));
    setLoading(false);

    if (!res.ok) {
      setError(typeof data.error === 'string' ? data.error : 'Could not save changes.');
      return;
    }

    if (data.waitlistedCategoryNames?.length > 0) {
      setNotice(
        `${data.waitlistedCategoryNames.join(', ')} ${data.waitlistedCategoryNames.length === 1 ? 'is' : 'are'} at capacity in this city — added to the waitlist instead.`,
      );
    }
    router.refresh();
  }

  if (!open) {
    return (
      <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
        Edit
      </Button>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="mt-3 flex w-full flex-col gap-3 rounded-lg border border-gray-200 bg-gray-50 p-3"
    >
      <p className="text-sm font-semibold text-gray-900">Edit pro profile</p>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor={`edit-pro-name-${proId}`} className="mb-1 block text-xs font-medium text-gray-700">
            Business name
          </label>
          <Input id={`edit-pro-name-${proId}`} required value={businessName} onChange={(e) => setBusinessName(e.target.value)} />
        </div>
        <div>
          <label htmlFor={`edit-pro-zip-${proId}`} className="mb-1 block text-xs font-medium text-gray-700">
            Service zip
          </label>
          <Input id={`edit-pro-zip-${proId}`} required value={serviceZip} onChange={(e) => setServiceZip(e.target.value)} />
        </div>
      </div>
      <div>
        <label htmlFor={`edit-pro-bio-${proId}`} className="mb-1 block text-xs font-medium text-gray-700">
          Description / bio
        </label>
        <Textarea id={`edit-pro-bio-${proId}`} required rows={3} value={bio} onChange={(e) => setBio(e.target.value)} />
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div>
          <label htmlFor={`edit-pro-years-${proId}`} className="mb-1 block text-xs font-medium text-gray-700">
            Years experience
          </label>
          <Input
            id={`edit-pro-years-${proId}`}
            type="number"
            min="0"
            required
            value={yearsExperience}
            onChange={(e) => setYearsExperience(e.target.value)}
          />
        </div>
        <div>
          <label htmlFor={`edit-pro-rate-${proId}`} className="mb-1 block text-xs font-medium text-gray-700">
            Hourly rate ($)
          </label>
          <Input id={`edit-pro-rate-${proId}`} type="number" min="0" value={hourlyRate} onChange={(e) => setHourlyRate(e.target.value)} />
        </div>
        <div>
          <label htmlFor={`edit-pro-radius-${proId}`} className="mb-1 block text-xs font-medium text-gray-700">
            Service radius (miles)
          </label>
          <Input
            id={`edit-pro-radius-${proId}`}
            type="number"
            min="1"
            required
            value={serviceRadiusMiles}
            onChange={(e) => setServiceRadiusMiles(e.target.value)}
          />
        </div>
      </div>
      <div>
        <span className="mb-1 block text-xs font-medium text-gray-700">Categories</span>
        <div className="flex flex-wrap gap-2">
          {categories.map((c) => {
            const selected = categoryIds.includes(c.id);
            return (
              <button
                type="button"
                key={c.id}
                onClick={() => toggleCategory(c.id)}
                className={`rounded-full border px-3 py-1 text-xs ${
                  selected ? 'border-brand-500 bg-brand-50 text-brand-700' : 'border-gray-300 text-gray-600'
                }`}
              >
                {c.name}
              </button>
            );
          })}
        </div>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor={`edit-pro-license-${proId}`} className="mb-1 block text-xs font-medium text-gray-700">
            License number
          </label>
          <Input id={`edit-pro-license-${proId}`} value={licenseNumber} onChange={(e) => setLicenseNumber(e.target.value)} />
        </div>
        <div className="flex items-end gap-4 pb-1.5">
          <label className="flex items-center gap-1.5 text-xs text-gray-700">
            <input
              type="checkbox"
              checked={isLicensed}
              onChange={(e) => setIsLicensed(e.target.checked)}
              className="h-3.5 w-3.5 rounded border-gray-300"
            />
            Licensed
          </label>
          <label className="flex items-center gap-1.5 text-xs text-gray-700">
            <input
              type="checkbox"
              checked={isInsured}
              onChange={(e) => setIsInsured(e.target.checked)}
              className="h-3.5 w-3.5 rounded border-gray-300"
            />
            Insured
          </label>
        </div>
      </div>
      {notice && <p className="text-sm text-amber-700">{notice}</p>}
      {error && <p className="text-sm text-red-600">{error}</p>}
      <div className="flex items-center gap-2">
        <Button type="submit" size="sm" disabled={loading}>
          {loading ? 'Saving…' : 'Save changes'}
        </Button>
        <button type="button" onClick={() => setOpen(false)} className="text-xs text-gray-500 hover:text-gray-600">
          Cancel
        </button>
      </div>
    </form>
  );
}
