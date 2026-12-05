import { getServerSession } from 'next-auth';
import { NextResponse, after } from 'next/server';

import { authOptions } from '@/lib/auth';
import { sendReviewRequestEmail } from '@/lib/email';
import { notify } from '@/lib/notify';
import { prisma } from '@/lib/prisma';

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: 'Not authenticated.' }, { status: 401 });
  }

  const booking = await prisma.booking.findUnique({
    where: { id },
    include: { request: { include: { customer: true } }, quote: { include: { proProfile: true } } },
  });
  if (!booking) return NextResponse.json({ error: 'Booking not found.' }, { status: 404 });
  if (booking.request.customerId !== session.user.id) {
    return NextResponse.json({ error: 'Not authorized.' }, { status: 403 });
  }
  if (booking.status === 'COMPLETED') {
    return NextResponse.json({ error: 'This booking is already marked complete.' }, { status: 409 });
  }

  await prisma.booking.update({
    where: { id: booking.id },
    data: { status: 'COMPLETED', completedAt: new Date(), reviewRequestSentAt: new Date() },
  });
  await prisma.serviceRequest.update({
    where: { id: booking.requestId },
    data: { status: 'COMPLETED' },
  });

  // Only now — confirmed complete, not merely quoted or booked — is it worth
  // asking the customer for a review.
  after(() =>
    sendReviewRequestEmail({
      to: booking.request.customer.email,
      requestTitle: booking.request.title,
      businessName: booking.quote.proProfile.businessName,
      requestId: booking.requestId,
    }),
  );
  after(() =>
    notify({
      userId: booking.request.customerId,
      type: 'REVIEW_REQUESTED',
      title: `How did it go with ${booking.quote.proProfile.businessName}?`,
      url: `/requests/${booking.requestId}`,
    }),
  );

  return NextResponse.json({ ok: true });
}
