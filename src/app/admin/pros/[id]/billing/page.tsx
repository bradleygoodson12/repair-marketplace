import Link from 'next/link';
import { notFound } from 'next/navigation';

import { Card, CardContent } from '@/components/ui/card';
import { getAdminSession } from '@/lib/admin';
import { prisma } from '@/lib/prisma';
import { stripe } from '@/lib/stripe';
import { formatCents, formatDate } from '@/lib/utils';

import { RefundButton } from './refund-button';

interface InvoiceRow {
  id: string;
  description: string;
  amountPaidCents: number;
  paidAt: Date;
  invoicePdf: string | null;
  paymentIntentId: string | null;
  amountRefundedCents: number;
}

export default async function AdminProBillingPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await getAdminSession();
  if (!session) return null; // layout.tsx already redirects; satisfies type narrowing below.

  const { id } = await params;
  const pro = await prisma.proProfile.findUnique({ where: { id } });
  if (!pro) notFound();

  let rows: InvoiceRow[] = [];
  let loadError = false;

  // Same reasoning as the pro's own receipts page: Stripe is the complete,
  // authoritative record of every fee charged (quote fee, change order fee,
  // subscription renewal) -- nothing here is reconstructed from our own
  // tables, so a refund issued here is always against a real Stripe charge.
  if (pro.stripeCustomerId) {
    try {
      const result = await stripe.invoices.list({
        customer: pro.stripeCustomerId,
        limit: 100,
        expand: ['data.payments.data.payment.payment_intent'],
      });
      const paid = result.data.filter((invoice) => invoice.status === 'paid');

      rows = await Promise.all(
        paid.map(async (invoice) => {
          const payment = invoice.payments?.data[0]?.payment;
          const paymentIntent = payment?.payment_intent;
          const paymentIntentId =
            typeof paymentIntent === 'string' ? paymentIntent : (paymentIntent?.id ?? null);

          // Best-effort -- an admin can still attempt a refund even if this
          // lookup fails; Stripe itself is the final authority and will
          // reject an attempt to over-refund regardless of what's shown here.
          let amountRefundedCents = 0;
          if (paymentIntentId) {
            try {
              const refunds = await stripe.refunds.list({ payment_intent: paymentIntentId, limit: 100 });
              amountRefundedCents = refunds.data.reduce((sum, r) => sum + r.amount, 0);
            } catch {
              // ignore
            }
          }

          return {
            id: invoice.id ?? invoice.number ?? crypto.randomUUID(),
            description: invoice.lines.data[0]?.description || invoice.description || 'Repair Bee fee',
            amountPaidCents: invoice.amount_paid,
            paidAt: invoice.status_transitions.paid_at
              ? new Date(invoice.status_transitions.paid_at * 1000)
              : new Date(invoice.created * 1000),
            invoicePdf: invoice.invoice_pdf ?? null,
            paymentIntentId,
            amountRefundedCents,
          };
        }),
      );
    } catch (error) {
      console.error('Failed to load Stripe invoices for admin billing view', error);
      loadError = true;
    }
  }

  return (
    <div>
      <div className="mb-4 flex items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-gray-900">Billing — {pro.businessName}</h2>
          <p className="text-sm text-gray-500">
            Every paid Stripe invoice (quote fees, change order fees, subscription renewals) for this pro.
          </p>
        </div>
        <Link href="/admin/pros" className="flex-shrink-0 text-sm font-medium text-brand-600 hover:underline">
          Back to pros
        </Link>
      </div>

      {!pro.stripeCustomerId && <p className="text-gray-500">This pro has never been charged — no Stripe customer on file.</p>}

      {loadError && (
        <Card className="mb-4 border-red-200 bg-red-50">
          <CardContent>
            <p className="text-sm text-red-700">Couldn&apos;t load Stripe invoices right now — try again shortly.</p>
          </CardContent>
        </Card>
      )}

      {!loadError && pro.stripeCustomerId && rows.length === 0 ? (
        <p className="text-gray-500">No paid invoices yet.</p>
      ) : (
        <div className="flex flex-col gap-2">
          {rows.map((row) => {
            const remainingCents = row.amountPaidCents - row.amountRefundedCents;
            return (
              <Card key={row.id}>
                <CardContent className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="font-medium text-gray-900">{row.description}</p>
                    <p className="text-sm text-gray-500">
                      {formatDate(row.paidAt)} &middot; {formatCents(row.amountPaidCents)} paid
                      {row.amountRefundedCents > 0 && (
                        <span className="text-amber-700"> &middot; {formatCents(row.amountRefundedCents)} refunded</span>
                      )}
                    </p>
                  </div>
                  <div className="flex flex-shrink-0 items-center gap-3">
                    {row.invoicePdf && (
                      <a
                        href={row.invoicePdf}
                        target="_blank"
                        rel="noreferrer"
                        className="text-sm font-medium text-brand-600 hover:underline"
                      >
                        Invoice
                      </a>
                    )}
                    {row.paymentIntentId && remainingCents > 0 ? (
                      <RefundButton paymentIntentId={row.paymentIntentId} maxAmountCents={remainingCents} />
                    ) : row.paymentIntentId ? (
                      <span className="text-sm text-gray-400">Fully refunded</span>
                    ) : null}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
