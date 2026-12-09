import Link from 'next/link';

/**
 * Required at every point a customer/agent submits a repair request directly
 * (the plain request form, the document-upload review step) — gates the
 * submit button and is recorded as ServiceRequest.termsAcknowledgedAt. The
 * Terms of Service link opens in a new tab so checking the box never loses
 * the form the person is in the middle of filling out.
 */
export function TermsAcknowledgmentCheckbox({
  checked,
  onChange,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <div className="rounded-lg border border-gray-200 p-3">
      <label className="flex items-start gap-2 text-sm font-medium text-gray-700">
        <input
          type="checkbox"
          required
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          className="mt-0.5 h-4 w-4 flex-shrink-0 rounded border-gray-300"
        />
        <span>
          I have read and agree to the{' '}
          <Link
            href="/terms"
            target="_blank"
            rel="noopener noreferrer"
            className="text-brand-700 underline hover:text-brand-800"
          >
            Terms of Service
          </Link>
          , and I understand it is my responsibility to verify any necessary license, insurance, and bond
          information for any professional I hire through Repair Bee.
        </span>
      </label>
    </div>
  );
}
