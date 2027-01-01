import { Resend } from 'resend';

import { recordError } from '@/lib/error-log';
import { notify } from '@/lib/notify';
import { prisma } from '@/lib/prisma';
import { checkRateLimit } from '@/lib/rate-limit';
import { formatCents, formatQuoteAmount } from '@/lib/utils';

const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null;

// Resend's default sandbox sender (no domain verification needed) only
// delivers to the account owner's own address — fine for building/testing
// this, but real pros won't receive anything until a verified domain
// replaces this. See README.
const FROM = process.env.RESEND_FROM_EMAIL || 'Repair Bee <onboarding@resend.dev>';
const SUPPORT_EMAIL = 'admin@repairbee.io';

function origin() {
  return process.env.NEXTAUTH_URL || 'http://localhost:3000';
}

function layout(heading: string, bodyHtml: string, ctaUrl: string, ctaLabel: string, maxWidthPx = 480) {
  return `
<div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif; max-width: ${maxWidthPx}px; margin: 0 auto; border: 1px solid #e4e4e7; border-radius: 12px; overflow: hidden;">
  <div style="background:#09090b; padding:20px 24px;">
    <span style="color:#ffffff; font-size:20px; font-weight:700;">Repair <span style="color:#f0b429;">Bee</span></span>
  </div>
  <div style="padding:28px 24px; color:#18181b;">
    <h1 style="font-size:18px; margin:0 0 14px; font-weight:700;">${heading}</h1>
    <div style="font-size:14px; line-height:1.6; color:#3f3f46;">${bodyHtml}</div>
    <a href="${ctaUrl}" style="display:inline-block; margin-top:20px; background:#f0b429; color:#09090b; padding:11px 22px; border-radius:8px; text-decoration:none; font-weight:600; font-size:14px;">${ctaLabel}</a>
  </div>
  <div style="padding:16px 24px; background:#fafafa; color:#a1a1aa; font-size:12px;">Repair Bee &middot; You're receiving this because of activity on your Repair Bee account.</div>
</div>`;
}

// A clickable, static thumbnail (a frame from the matching video, with a
// play button composited on top) that links out to the real video --
// actual <video> playback isn't reliably supported across email clients
// (Outlook strips it; most webmail does too), so a thumbnail that opens the
// real player in a browser is the standard, broadly-working substitute for
// "embedding video" in an email. "pro" points at the pro-specific pitch
// (public/pro-explainer.mp4, also shown on /pro/signup); "customer" points
// at the full end-to-end process video for homeowners/agents/inspectors
// (public/customer-explainer.mp4, also shown on /how-it-works) -- showing a
// pro the general video or a homeowner the pro-only pitch is the exact
// mismatch this variant split fixes.
function videoThumbnail(variant: 'pro' | 'customer') {
  const { href, image } =
    variant === 'pro'
      ? { href: `${origin()}/pro/signup`, image: 'email-video-thumbnail-pro.jpg' }
      : { href: `${origin()}/how-it-works`, image: 'email-video-thumbnail-customer.jpg' };

  return `<a href="${href}" style="display:block; margin-top:16px;">
    <img
      src="${origin()}/${image}"
      width="420"
      alt="Watch: how Repair Bee works"
      style="display:block; width:100%; max-width:420px; border-radius:8px; border:1px solid #27272a;"
    />
  </a>`;
}

async function sendEmail(
  to: string,
  subject: string,
  html: string,
  attachments?: { filename: string; content: string; contentType: string }[],
  replyTo?: string,
) {
  if (!resend) {
    console.log(`[email] RESEND_API_KEY not set — skipping "${subject}" to ${to}`);
    return;
  }
  // The Resend SDK doesn't throw on an API/network failure — it resolves
  // normally with { data: null, error }, so a plain try/catch here would
  // never actually see a real send failure. Both paths funnel into the same
  // handling below.
  let sendError: unknown = null;
  try {
    const result = await resend.emails.send({
      from: FROM,
      to,
      subject,
      html,
      attachments,
      ...(replyTo ? { replyTo } : {}),
    });
    sendError = result.error;
  } catch (error) {
    sendError = error;
  }

  if (sendError) {
    console.error(`[email] Failed to send "${subject}" to ${to}:`, sendError);

    // In-app notification only — never an alert *email* here. If sending is
    // broken (bad API key, unverified domain), an alert email would hit
    // this exact failure path and loop forever. /admin/errors still gets
    // every occurrence either way.
    const { message } = await recordError('email:send', sendError, { to, subject });
    const allowed = await checkRateLimit('admin-error-alert:email:send', 1, 15 * 60 * 1000);
    if (allowed) {
      const admins = await prisma.user.findMany({ where: { role: 'ADMIN' }, select: { id: true } });
      await Promise.all(
        admins.map((admin) =>
          notify({
            userId: admin.id,
            type: 'SYSTEM_ERROR',
            title: 'Email sending is failing',
            body: message,
            url: '/admin/errors',
          }),
        ),
      );
    }
  }
}

export async function sendVerificationEmail(params: { to: string; token: string; redirect?: string }) {
  const url = `${origin()}/verify-email?token=${params.token}${
    params.redirect ? `&redirect=${encodeURIComponent(params.redirect)}` : ''
  }`;
  await sendEmail(
    params.to,
    'Verify your email for Repair Bee',
    layout(
      'Confirm your email address',
      `<p style="margin:0;">Click below to verify your email and activate your Repair Bee account. This link expires in 24 hours.</p>`,
      url,
      'Verify email',
    ),
  );
}

export async function sendPasswordResetEmail(params: { to: string; token: string }) {
  const url = `${origin()}/reset-password?token=${params.token}`;
  await sendEmail(
    params.to,
    'Reset your Repair Bee password',
    layout(
      'Reset your password',
      `<p style="margin:0;">Click below to choose a new password. This link expires in 1 hour. If you didn't request this, you can ignore this email — your password won't change.</p>`,
      url,
      'Reset password',
    ),
  );
}

export async function sendNewLeadEmail(params: {
  to: string;
  businessName: string;
  requestTitle: string;
  categoryName: string;
  city: string;
  state: string;
  requestId: string;
}) {
  const url = `${origin()}/requests/${params.requestId}`;
  await sendEmail(
    params.to,
    `New ${params.categoryName} lead in ${params.city}, ${params.state}`,
    layout(
      'A new job matches your service area',
      `<p style="margin:0 0 8px;"><strong>${params.requestTitle}</strong></p>
       <p style="margin:0;">${params.categoryName} &middot; ${params.city}, ${params.state}</p>`,
      url,
      'View & send a quote',
    ),
  );
}

// One email per matching pro for a whole batch of line items created from a
// single repair-document upload (one property, several requests at once) —
// rather than sendNewLeadEmail firing separately per line item that pro
// happens to match.
export async function sendNewLeadsBatchEmail(params: {
  to: string;
  businessName: string;
  items: { title: string; categoryName: string }[];
  city: string;
  state: string;
}) {
  const url = `${origin()}/dashboard/pro`;
  const itemsHtml = params.items
    .map((item) => `<li style="margin:0 0 4px;"><strong>${item.title}</strong> &middot; ${item.categoryName}</li>`)
    .join('');
  const count = params.items.length;
  await sendEmail(
    params.to,
    `${count} new lead${count === 1 ? '' : 's'} in ${params.city}, ${params.state}`,
    layout(
      `${count} new job${count === 1 ? ' matches' : 's match'} your service area`,
      `<p style="margin:0 0 8px;">From one property in ${params.city}, ${params.state}:</p>
       <ul style="margin:0; padding-left:20px;">${itemsHtml}</ul>`,
      url,
      'View & send quotes',
    ),
  );
}

// Same trigger as sendNewLeadEmail, but for a contractor who's only been
// invited (PreferredContractor, status INVITED) -- no account to view the
// lead with yet, so this links to signup instead of the request itself;
// once they join and get verified, the dashboard's live category/zip
// matching picks this request (and anything else still open) up on its own.
export async function sendInvitedContractorNewLeadEmail(params: {
  to: string;
  contractorName: string;
  requestTitle: string;
  categoryName: string;
  city: string;
  state: string;
}) {
  const url = `${origin()}/pro/signup`;
  await sendEmail(
    params.to,
    `New ${params.categoryName} lead in ${params.city}, ${params.state}`,
    layout(
      'A job just came in that matches your trade',
      `<p style="margin:0 0 8px;">Hi ${params.contractorName},</p>
       <p style="margin:0 0 8px;"><strong>${params.requestTitle}</strong></p>
       <p style="margin:0 0 8px;">${params.categoryName} &middot; ${params.city}, ${params.state}</p>
       <p style="margin:0;">Sign up on Repair Bee to view the details and send a quote — it's free to browse, you only pay a small fee when you choose to quote.</p>`,
      url,
      'Sign up to view & quote',
    ),
  );
}

// Batched counterpart to sendInvitedContractorNewLeadEmail, for the same
// multi-request-from-one-upload case sendNewLeadsBatchEmail handles.
export async function sendInvitedContractorNewLeadsBatchEmail(params: {
  to: string;
  contractorName: string;
  items: { title: string; categoryName: string }[];
  city: string;
  state: string;
}) {
  const url = `${origin()}/pro/signup`;
  const itemsHtml = params.items
    .map((item) => `<li style="margin:0 0 4px;"><strong>${item.title}</strong> &middot; ${item.categoryName}</li>`)
    .join('');
  const count = params.items.length;
  await sendEmail(
    params.to,
    `${count} new lead${count === 1 ? '' : 's'} in ${params.city}, ${params.state}`,
    layout(
      `${count} new job${count === 1 ? ' matches' : 's match'} your trade`,
      `<p style="margin:0 0 8px;">Hi ${params.contractorName},</p>
       <p style="margin:0 0 8px;">From one property in ${params.city}, ${params.state}:</p>
       <ul style="margin:0 0 8px; padding-left:20px;">${itemsHtml}</ul>
       <p style="margin:0;">Sign up on Repair Bee to view the details and send quotes — it's free to browse, you only pay a small fee when you choose to quote.</p>`,
      url,
      'Sign up to view & quote',
    ),
  );
}

export async function sendRequestsBatchSubmittedEmail(params: {
  to: string;
  items: { title: string }[];
  propertyAddress: string;
}) {
  const url = `${origin()}/dashboard/customer`;
  const itemsHtml = params.items.map((item) => `<li style="margin:0 0 4px;">${item.title}</li>`).join('');
  const count = params.items.length;
  await sendEmail(
    params.to,
    `${count} request${count === 1 ? '' : 's'} submitted — ${params.propertyAddress}`,
    layout(
      'Your requests are live',
      `<p style="margin:0 0 8px;">We've posted the following to matching pros for <strong>${params.propertyAddress}</strong>:</p>
       <ul style="margin:0; padding-left:20px;">${itemsHtml}</ul>
       <p style="margin:8px 0 0;">You'll get an email as soon as quotes start coming in.</p>`,
      url,
      'View your requests',
    ),
  );
}

// Sent once, right when an inspector submits a batch of repair requests on
// behalf of someone who didn't have a Repair Bee account yet (see
// api/inspector/repair-documents/[id]/submit) — combines "here's what was
// submitted" with "here's how to log in and see it," since there's nothing
// to look at yet without an account. Reuses the existing password-reset
// flow for the claim link rather than inventing new auth plumbing — setting
// a password there also verifies the email, exactly like a normal reset.
export async function sendInspectorReferralClaimEmail(params: {
  to: string;
  name: string;
  inspectorCompanyName: string;
  items: { title: string }[];
  propertyAddress: string;
  token: string;
  expiresInDays: number;
}) {
  const url = `${origin()}/reset-password?token=${params.token}`;
  const itemsHtml = params.items.map((item) => `<li style="margin:0 0 4px;">${item.title}</li>`).join('');
  const count = params.items.length;
  await sendEmail(
    params.to,
    `${params.inspectorCompanyName} submitted ${count} repair quote request${count === 1 ? '' : 's'} for you`,
    layout(
      'Repair quotes are on the way',
      `<p style="margin:0 0 8px;">Hi ${params.name}, ${params.inspectorCompanyName} used Repair Bee to request quotes for the following at <strong>${params.propertyAddress}</strong>:</p>
       <ul style="margin:0 0 14px; padding-left:20px;">${itemsHtml}</ul>
       <p style="margin:0 0 8px;">Set a password below to create your account and see quotes as pros send them — this link works for ${params.expiresInDays} days.</p>`,
      url,
      'Set up my account',
    ),
  );
}

// Sent when someone submits a job request without being logged in (see
// api/requests) and no account existed yet for their email — same reasoning
// as sendInspectorReferralClaimEmail (reuses the password-reset flow for the
// claim link), just for the self-serve guest path instead of an inspector
// acting on someone else's behalf.
export async function sendGuestRequestClaimEmail(params: {
  to: string;
  name: string;
  requestTitle: string;
  token: string;
  expiresInDays: number;
}) {
  const url = `${origin()}/reset-password?token=${params.token}`;
  await sendEmail(
    params.to,
    `Request submitted — "${params.requestTitle}"`,
    layout(
      'Your request is live',
      `<p style="margin:0 0 8px;">Hi ${params.name}, we've posted <strong>${params.requestTitle}</strong> to matching pros in your area.</p>
       <p style="margin:0 0 8px;">Set a password below to create your free account and see quotes as pros send them — this link works for ${params.expiresInDays} days.</p>`,
      url,
      'Set up my account',
    ),
  );
}

// Sent right after a signed-out visitor starts the repair-list upload flow
// (see api/guest-session) and gets auto-logged-in to continue in the same
// sitting — unlike sendGuestRequestClaimEmail, nothing downstream is
// blocked on this landing (they're already in), so it's just here to let
// them get back in later from a different device or after this session
// expires.
export async function sendGuestAccountStartedEmail(params: {
  to: string;
  name: string;
  token: string;
  expiresInDays: number;
}) {
  const url = `${origin()}/reset-password?token=${params.token}`;
  await sendEmail(
    params.to,
    'Your Repair Bee account is ready',
    layout(
      'Your account is ready',
      `<p style="margin:0 0 8px;">Hi ${params.name}, we've started a free Repair Bee account for you so you can track your repair requests and see quotes as pros send them.</p>
       <p style="margin:0 0 8px;">Set a password below any time so you can always get back in — this link works for ${params.expiresInDays} days.</p>`,
      url,
      'Set my password',
    ),
  );
}

export async function sendNewMessageEmail(params: {
  to: string;
  requestTitle: string;
  senderName: string;
  messageBody: string;
  requestId: string;
}) {
  const url = `${origin()}/requests/${params.requestId}`;
  const preview = params.messageBody.length > 200 ? `${params.messageBody.slice(0, 200)}…` : params.messageBody;
  await sendEmail(
    params.to,
    `New message about "${params.requestTitle}"`,
    layout(
      `${params.senderName} sent you a message`,
      `<p style="margin:0 0 8px; color:#71717a;">Re: ${params.requestTitle}</p>
       <p style="margin:0; padding:12px; background:#fafafa; border-radius:8px; white-space:pre-wrap;">${preview}</p>`,
      url,
      'Reply',
    ),
  );
}

export async function sendQuoteSubmittedEmail(params: {
  to: string;
  requestTitle: string;
  propertyAddress: string;
  businessName: string;
  priceCents: number;
  priceMaxCents?: number | null;
  isEstimate: boolean;
  requiresMoreInfo?: boolean;
  requestId: string;
}) {
  const url = `${origin()}/requests/${params.requestId}`;
  const amount = formatQuoteAmount(params.priceCents, params.priceMaxCents);
  const amountLabel = params.isEstimate ? `Estimate: ${amount}` : amount;
  const moreInfoNote = params.requiresMoreInfo
    ? `<p style="margin:6px 0 0; color:#71717a; font-size:13px;">${params.businessName} may need more information (e.g. a site visit) before this becomes a firm price.</p>`
    : '';
  await sendEmail(
    params.to,
    `A pro quoted your job — "${params.requestTitle}"`,
    layout(
      'A pro has quoted your job',
      `<p style="margin:0 0 8px;"><strong>${params.businessName}</strong> quoted <strong>${params.requestTitle}</strong> at ${params.propertyAddress}.</p>
       <p style="margin:0;">${amountLabel}</p>${moreInfoNote}`,
      url,
      'Click here to view',
    ),
  );
}

// Sent to the PRO right after their own quote goes live — not a Stripe
// receipt copy, but written to read like one: a pay-per-quote pro was just
// charged the flat quote fee and this confirms it for their records, while
// a subscriber (who owes nothing per quote) gets the same thank-you without
// any charge language.
export async function sendQuoteConfirmationEmail(params: {
  to: string;
  requestTitle: string;
  propertyAddress: string;
  requestId: string;
  feeChargedCents: number | null;
  // Why no fee was charged, when feeChargedCents is null — distinct copy
  // per reason so a referral-credit-covered quote doesn't get told it was
  // this pro's "first quote" when it may well not be.
  waiverReason?: 'FIRST_QUOTE_FREE' | 'REFERRAL_CREDIT';
}) {
  const url = `${origin()}/requests/${params.requestId}`;
  const feeHtml = params.feeChargedCents
    ? `<p style="margin:0;">You were charged <strong>${formatCents(params.feeChargedCents)}</strong> for this quote — here's your receipt for your records.</p>`
    : params.waiverReason === 'FIRST_QUOTE_FREE'
      ? `<p style="margin:0; color:#71717a;">No quote fee was charged — your first quote on Repair Bee is on us!</p>`
      : params.waiverReason === 'REFERRAL_CREDIT'
        ? `<p style="margin:0; color:#71717a;">No quote fee was charged — covered by your referral credits.</p>`
        : `<p style="margin:0; color:#71717a;">No quote fee was charged — this one's covered by your subscription.</p>`;
  await sendEmail(
    params.to,
    `Receipt for your quote — "${params.requestTitle}"`,
    layout(
      'Thank you for the quote',
      `<p style="margin:0 0 8px;">Thank you for quoting <strong>${params.requestTitle}</strong> at ${params.propertyAddress}. The customer has been notified.</p>
       ${feeHtml}`,
      url,
      'View request',
    ),
  );
}

export async function sendRequestSubmittedEmail(params: { to: string; requestTitle: string; requestId: string }) {
  const url = `${origin()}/requests/${params.requestId}`;
  await sendEmail(
    params.to,
    `Request submitted — "${params.requestTitle}"`,
    layout(
      'Your request is live',
      `<p style="margin:0;">We've posted <strong>${params.requestTitle}</strong> to matching pros in your area. You'll get an email as soon as quotes start coming in.</p>`,
      url,
      'View request',
    ),
  );
}

export async function sendQuoteExpiringReminderEmail(params: {
  to: string;
  businessName: string;
  requestTitle: string;
  requestId: string;
}) {
  const url = `${origin()}/requests/${params.requestId}`;
  await sendEmail(
    params.to,
    `Expiring soon — "${params.requestTitle}"`,
    layout(
      'This lead expires in 24 hours',
      `<p style="margin:0;">You haven't sent a quote for <strong>${params.requestTitle}</strong> yet — it closes to new quotes in about 24 hours. Send one now if you're interested.</p>`,
      url,
      'View & send a quote',
    ),
  );
}

export async function sendRequestExpiredEmail(params: { to: string; requestTitle: string; requestId: string }) {
  const url = `${origin()}/requests/${params.requestId}`;
  await sendEmail(
    params.to,
    `Request expired — "${params.requestTitle}"`,
    layout(
      'Your request closed without a hire',
      `<p style="margin:0 0 8px;"><strong>${params.requestTitle}</strong> didn't get booked within 72 hours, so it's closed to new quotes.</p>
       <p style="margin:0;">Still need this done? You can re-submit it in one click — no need to fill out the form again.</p>`,
      url,
      'View & re-submit',
    ),
  );
}

export interface QuoteRecapRow {
  categoryName: string;
  businessName: string;
  priceCents: number;
  priceMaxCents: number | null;
  isEstimate: boolean;
  requiresMoreInfo: boolean;
  avgRating: number;
  reviewCount: number;
  email: string;
  phone: string | null;
  responseTimeMs: number;
  responseTimeLabel: string;
}

export async function sendQuoteRecapEmail(params: { to: string; address: string; rows: QuoteRecapRow[]; csv: string }) {
  const url = `${origin()}/dashboard/customer`;
  const tableRows = params.rows
    .map(
      (r) => `<tr>
        <td style="padding:8px 10px;border-bottom:1px solid #f0f0f0;vertical-align:top;">${r.categoryName}</td>
        <td style="padding:8px 10px;border-bottom:1px solid #f0f0f0;vertical-align:top;">
          <strong>${r.businessName}</strong><br/>
          <span style="color:#a1a1aa;font-size:12px;">
            ${r.avgRating > 0 ? `${r.avgRating.toFixed(1)}★ (${r.reviewCount})` : 'No ratings yet'} &middot; responded in ${r.responseTimeLabel}
          </span>
        </td>
        <td style="padding:8px 10px;border-bottom:1px solid #f0f0f0;vertical-align:top;">${formatQuoteAmount(r.priceCents, r.priceMaxCents)}${r.isEstimate ? ' (est.)' : ''}${r.requiresMoreInfo ? ' <span style="color:#a1a1aa;">(more info needed)</span>' : ''}</td>
        <td style="padding:8px 10px;border-bottom:1px solid #f0f0f0;vertical-align:top;"><a href="mailto:${r.email}" style="color:#b06f12;">${r.email}</a></td>
        <td style="padding:8px 10px;border-bottom:1px solid #f0f0f0;vertical-align:top;">${r.phone ? `<a href="tel:${r.phone}" style="color:#b06f12;">${r.phone}</a>` : '—'}</td>
      </tr>`,
    )
    .join('');

  await sendEmail(
    params.to,
    `Your quote recap — ${params.address}`,
    layout(
      'Here are the quotes you received',
      `<p style="margin:0 0 14px;">These requests at <strong>${params.address}</strong> closed without a booking, but ${params.rows.length} quote${params.rows.length === 1 ? '' : 's'} came in before they did — listed here with the highest-rated, fastest-responding pros first.</p>
       <table style="width:100%;border-collapse:collapse;font-size:13px;">
         <thead>
           <tr style="text-align:left;color:#71717a;">
             <th style="padding:6px 10px;border-bottom:2px solid #e4e4e7;">Trade</th>
             <th style="padding:6px 10px;border-bottom:2px solid #e4e4e7;">Pro</th>
             <th style="padding:6px 10px;border-bottom:2px solid #e4e4e7;">Quote</th>
             <th style="padding:6px 10px;border-bottom:2px solid #e4e4e7;">Email</th>
             <th style="padding:6px 10px;border-bottom:2px solid #e4e4e7;">Phone</th>
           </tr>
         </thead>
         <tbody>${tableRows}</tbody>
       </table>
       <p style="margin:16px 0 0;">A copy is also attached as a spreadsheet.</p>`,
      url,
      'View your dashboard',
      640,
    ),
    [{ filename: 'quote-recap.csv', content: params.csv, contentType: 'text/csv' }],
  );
}

export async function sendRevisionRequestedEmail(params: {
  to: string;
  requestTitle: string;
  customerName: string;
  message: string;
  requestId: string;
}) {
  const url = `${origin()}/requests/${params.requestId}`;
  await sendEmail(
    params.to,
    `Revision requested — "${params.requestTitle}"`,
    layout(
      'The customer asked for a change to your quote',
      `<p style="margin:0 0 8px;">${params.customerName} would like a revision to your quote for <strong>${params.requestTitle}</strong>:</p>
       <p style="margin:0; padding:12px; background:#fafafa; border-radius:8px; white-space:pre-wrap;">${params.message}</p>
       <p style="margin:8px 0 0;">Update and resubmit your quote whenever you're ready — it replaces your current one.</p>`,
      url,
      'Update quote',
    ),
  );
}

export async function sendProjectUpdateEmail(params: {
  to: string;
  requestTitle: string;
  businessName: string;
  note: string;
  photoCount: number;
  requestId: string;
}) {
  const url = `${origin()}/requests/${params.requestId}`;
  await sendEmail(
    params.to,
    `Progress update — "${params.requestTitle}"`,
    layout(
      'A new progress update was posted',
      `<p style="margin:0 0 8px;"><strong>${params.businessName}</strong> posted an update on <strong>${params.requestTitle}</strong>${params.photoCount > 0 ? ` with ${params.photoCount} photo${params.photoCount === 1 ? '' : 's'}` : ''}:</p>
       <p style="margin:0; padding:12px; background:#fafafa; border-radius:8px; white-space:pre-wrap;">${params.note}</p>`,
      url,
      'View update',
    ),
  );
}

export async function sendProInvitedEmail(params: {
  to: string;
  businessName: string;
  requestTitle: string;
  categoryName: string;
  requestId: string;
}) {
  const url = `${origin()}/requests/${params.requestId}`;
  await sendEmail(
    params.to,
    `You've been invited to quote — "${params.requestTitle}"`,
    layout(
      'A job was sent your way',
      `<p style="margin:0 0 8px;">Repair Bee thinks <strong>${params.businessName}</strong> would be a great fit for this ${params.categoryName} job:</p>
       <p style="margin:0;"><strong>${params.requestTitle}</strong></p>`,
      url,
      'View & send a quote',
    ),
  );
}

export async function sendAppointmentScheduledEmail(params: {
  to: string;
  requestTitle: string;
  scheduledDate: Date;
  requestId: string;
}) {
  const url = `${origin()}/requests/${params.requestId}`;
  const dateLabel = params.scheduledDate.toLocaleString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
  await sendEmail(
    params.to,
    `Appointment scheduled — "${params.requestTitle}"`,
    layout(
      'An appointment date was set',
      `<p style="margin:0;">The appointment for <strong>${params.requestTitle}</strong> is set for <strong>${dateLabel}</strong>.</p>`,
      url,
      'View details',
    ),
  );
}

export async function sendAppointmentReminderEmail(params: {
  to: string;
  requestTitle: string;
  scheduledDate: Date;
  requestId: string;
}) {
  const url = `${origin()}/requests/${params.requestId}`;
  const dateLabel = params.scheduledDate.toLocaleString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
  await sendEmail(
    params.to,
    `Reminder: upcoming appointment — "${params.requestTitle}"`,
    layout(
      'Upcoming appointment reminder',
      `<p style="margin:0;">Just a reminder — the appointment for <strong>${params.requestTitle}</strong> is coming up on <strong>${dateLabel}</strong>.</p>`,
      url,
      'View details',
    ),
  );
}

export async function sendChangeOrderSubmittedEmail(params: { to: string; requestTitle: string; requestId: string }) {
  const url = `${origin()}/requests/${params.requestId}`;
  await sendEmail(
    params.to,
    `Change order submitted — "${params.requestTitle}"`,
    layout(
      'Your change order is in',
      `<p style="margin:0;">We've sent your change order for <strong>${params.requestTitle}</strong> to the customer for approval.</p>`,
      url,
      'View request',
    ),
  );
}

export async function sendChangeOrderApprovalRequestedEmail(params: {
  to: string;
  requestTitle: string;
  businessName: string;
  description: string;
  additionalPriceCents: number;
  requestId: string;
}) {
  const url = `${origin()}/requests/${params.requestId}`;
  await sendEmail(
    params.to,
    `Change order needs your approval — "${params.requestTitle}"`,
    layout(
      'Additional work proposed',
      `<p style="margin:0 0 8px;"><strong>${params.businessName}</strong> proposed additional work on <strong>${params.requestTitle}</strong> for ${formatCents(params.additionalPriceCents)}:</p>
       <p style="margin:0; padding:12px; background:#fafafa; border-radius:8px; white-space:pre-wrap;">${params.description}</p>`,
      url,
      'Review change order',
    ),
  );
}

export async function sendChangeOrderApprovedEmail(params: {
  to: string;
  requestTitle: string;
  additionalPriceCents: number;
  requestId: string;
}) {
  const url = `${origin()}/requests/${params.requestId}`;
  await sendEmail(
    params.to,
    `Change order approved — "${params.requestTitle}"`,
    layout(
      'The customer approved your change order',
      `<p style="margin:0;">Your change order for <strong>${params.requestTitle}</strong> (${formatCents(params.additionalPriceCents)}) was approved.</p>`,
      url,
      'View request',
    ),
  );
}

export async function sendChangeOrderDeclinedEmail(params: { to: string; requestTitle: string; requestId: string }) {
  const url = `${origin()}/requests/${params.requestId}`;
  await sendEmail(
    params.to,
    `Change order declined — "${params.requestTitle}"`,
    layout(
      'The customer declined your change order',
      `<p style="margin:0;">Your change order for <strong>${params.requestTitle}</strong> was declined.</p>`,
      url,
      'View request',
    ),
  );
}

export async function sendQuoteNotSelectedEmail(params: { to: string; requestTitle: string; requestId: string }) {
  const url = `${origin()}/requests/${params.requestId}`;
  await sendEmail(
    params.to,
    `Quote not selected — "${params.requestTitle}"`,
    layout(
      'The customer went with another quote',
      `<p style="margin:0;">The customer chose a different pro for <strong>${params.requestTitle}</strong>. No action needed — keep an eye out for new leads in your area.</p>`,
      url,
      'View request',
    ),
  );
}

export async function sendQuoteRevisedEmail(params: {
  to: string;
  requestTitle: string;
  businessName: string;
  priceCents: number;
  priceMaxCents?: number | null;
  isEstimate: boolean;
  requiresMoreInfo?: boolean;
  requestId: string;
}) {
  const url = `${origin()}/requests/${params.requestId}`;
  const amount = formatQuoteAmount(params.priceCents, params.priceMaxCents);
  const amountLabel = params.isEstimate ? `Estimate: ${amount}` : amount;
  const moreInfoNote = params.requiresMoreInfo
    ? `<p style="margin:6px 0 0; color:#71717a; font-size:13px;">${params.businessName} may need more information (e.g. a site visit) before this becomes a firm price.</p>`
    : '';
  await sendEmail(
    params.to,
    `Quote revised — "${params.requestTitle}"`,
    layout(
      'A quote was updated',
      `<p style="margin:0 0 8px;"><strong>${params.businessName}</strong> revised their quote for <strong>${params.requestTitle}</strong>.</p>
       <p style="margin:0;">New amount: ${amountLabel}</p>${moreInfoNote}`,
      url,
      'View quote',
    ),
  );
}

export async function sendQuoteAcceptedEmail(params: {
  to: string;
  businessName: string;
  requestTitle: string;
  customerName: string;
  requestId: string;
}) {
  const url = `${origin()}/requests/${params.requestId}`;
  await sendEmail(
    params.to,
    `Your quote was accepted — "${params.requestTitle}"`,
    layout(
      'You got the job!',
      `<p style="margin:0;">${params.customerName} accepted your quote for <strong>${params.requestTitle}</strong>. Coordinate scheduling and payment directly with them.</p>`,
      url,
      'View job details',
    ),
  );
}

export async function sendSubscriptionPastDueEmail(params: { to: string; businessName: string }) {
  const url = `${origin()}/dashboard/pro`;
  await sendEmail(
    params.to,
    'Your Repair Bee subscription payment failed',
    layout(
      'Update your billing to keep seeing leads',
      `<p style="margin:0;">We couldn't process your latest subscription payment. Your account will lose access to job leads until this is resolved.</p>`,
      url,
      'Update billing',
    ),
  );
}

export async function sendProWelcomeEmail(params: {
  to: string;
  businessName: string;
  quotePriceDollars: number;
  subscriptionPriceDollars: number;
  // True when every category this pro picked is auto-approvable — they're
  // already verified, so the "what happens next" section shouldn't claim
  // they're waiting on review (see api/pro-profile/route.ts).
  verifiedImmediately?: boolean;
}) {
  const url = `${origin()}/dashboard/pro`;
  const whatsNextHtml = params.verifiedImmediately
    ? `<p style="margin:0 0 14px;">Your profile is already live — every category you picked gets approved instantly, so you can see matching leads in your area right now.</p>`
    : `<p style="margin:0 0 14px;">Our team reviews every new pro profile before it goes live — this usually takes a day or two. You'll get a separate email the moment you're verified.</p>`;
  await sendEmail(
    params.to,
    'Welcome to Repair Bee — here’s how it works',
    layout(
      'Welcome to Repair Bee!',
      `<p style="margin:0 0 14px;">Thanks for joining, ${params.businessName}. Here's what to expect.</p>

       <p style="margin:0 0 2px; font-weight:600; color:#18181b;">What happens next</p>
       ${whatsNextHtml}

       <p style="margin:0 0 2px; font-weight:600; color:#18181b;">How leads work</p>
       <p style="margin:0 0 14px;">Once verified, you'll see every job that matches your service categories and area — free to view, no obligation. Leads aren't assigned to one pro; everyone who matches gets to look and decide whether to send a quote.</p>

       <p style="margin:0 0 2px; font-weight:600; color:#18181b;">Be quick to quote</p>
       <p style="margin:0 0 14px;">Speed matters. Customers often go with whoever responds first and quotes clearly — the faster you review a lead and send a quote, the better your odds of winning the job.</p>

       <p style="margin:0 0 2px; font-weight:600; color:#18181b;">Pay-per-quote vs. subscription</p>
       <p style="margin:0 0 6px;">You choose how you pay for sending quotes, and can switch anytime from your dashboard — and your very first quote is free, on us:</p>
       <ul style="margin:0 0 14px; padding-left:18px;">
         <li style="margin:0 0 4px;"><strong>Pay-per-quote ($${params.quotePriceDollars}/quote)</strong> — the default, and what most pros stick with. No monthly cost, you only pay when you actually send a quote.</li>
         <li><strong>Subscription ($${params.subscriptionPriceDollars}/month — early-bird rate)</strong> — unlimited quotes, no per-quote fee, for pros sending a high volume of quotes. This is an introductory price and may rise over time.</li>
       </ul>

       <p style="margin:0 0 2px; font-weight:600; color:#18181b;">Get the most out of your profile</p>
       <p style="margin:0 0 14px;">Select every category you're legally qualified to perform, not just your main trade — more categories means more matching leads. Adding your license/insurance info and portfolio photos helps too; fuller profiles stand out to customers.</p>

       <p style="margin:0 0 2px; font-weight:600; color:#18181b;">Stay active</p>
       <p style="margin:0;">Account and quoting activity is monitored — if engagement stays low for a prolonged period, it could lead to account suspension or removal, to help keep Repair Bee a high-quality platform for everyone.</p>`,
      url,
      'Go to your dashboard',
    ),
  );
}

export async function sendCustomerWelcomeEmail(params: { to: string; name: string }) {
  const url = `${origin()}/dashboard/customer`;
  await sendEmail(
    params.to,
    'Welcome to Repair Bee — here’s how it works',
    layout(
      'Welcome to Repair Bee!',
      `<p style="margin:0 0 14px;">Thanks for joining, ${params.name}. Here's how to get the most out of it.</p>

       <p style="margin:0 0 2px; font-weight:600; color:#18181b;">Two ways to get started</p>
       <p style="margin:0 0 14px;">Post a repair need directly, or upload an inspection report or repair list — we'll pull out every repair item automatically and match each one to the right type of local pro, so you get quotes from several pros at once with no repeat data entry.</p>

       <p style="margin:0 0 2px; font-weight:600; color:#18181b;">Working on behalf of a client?</p>
       <p style="margin:0 0 14px;">If you're a real estate agent posting on behalf of a buyer or seller, check "post as agent" when you submit a request and add your client's email — they'll get a copy of every quote notification automatically, so they stay in the loop without needing their own account.</p>

       <p style="margin:0 0 2px; font-weight:600; color:#18181b;">Already have contractors you trust?</p>
       <p style="margin:0 0 14px;">Recommend them from your dashboard and we'll invite them to join Repair Bee as a pro — handy if you work with the same trades across multiple properties or clients.</p>

       <p style="margin:0 0 2px; font-weight:600; color:#18181b;">Every lead is free to post</p>
       <p style="margin:0;">There's no cost to you to post a request, get quotes, or message pros — you only ever pay the pro you choose, directly, for the actual repair work.</p>`,
      url,
      'Go to your dashboard',
    ),
  );
}

export async function sendContractorListNudgeEmail(params: { to: string; name: string }) {
  const url = `${origin()}/dashboard/customer`;
  await sendEmail(
    params.to,
    'Help us grow the Repair Bee contractor network',
    layout(
      'Already have contractors you trust?',
      `<p style="margin:0 0 14px;">Hi ${params.name}, quick one — Repair Bee is actively growing its network of local pros, and you can help.</p>
       <p style="margin:0 0 14px;">If you've got contractors you already use and trust, add them from your dashboard and we'll send them an invite to join Repair Bee as a pro. Takes under a minute per contractor, and it's the fastest way to make sure the trades you already rely on are the ones you're matched with here too.</p>
       <p style="margin:0;">No obligation on their end — they just get an invite to look at it.</p>`,
      url,
      'Recommend a contractor',
    ),
  );
}

export async function sendProVerifiedEmail(params: { to: string; businessName: string }) {
  const url = `${origin()}/dashboard/pro`;
  await sendEmail(
    params.to,
    "You're verified on Repair Bee",
    layout(
      "You're verified!",
      `<p style="margin:0;">Your pro profile has been reviewed and verified. You can now subscribe to start seeing and quoting job leads in your area.</p>`,
      url,
      'Go to your dashboard',
    ),
  );
}

export async function sendWaitlistJoinedEmail(params: { to: string; categoryName: string; city: string; state: string }) {
  const url = `${origin()}/dashboard/pro`;
  await sendEmail(
    params.to,
    `You're on the waitlist for ${params.categoryName} in ${params.city}`,
    layout(
      "You're on the waitlist",
      `<p style="margin:0;">${params.categoryName} in ${params.city}, ${params.state} is at capacity right now. We'll email you the moment a spot opens up — no action needed until then.</p>`,
      url,
      'View your dashboard',
    ),
  );
}

export async function sendWaitlistSpotOfferedEmail(params: {
  to: string;
  businessName: string;
  categoryName: string;
  city: string;
  state: string;
  expiresAt: Date;
}) {
  const url = `${origin()}/dashboard/pro`;
  await sendEmail(
    params.to,
    `A ${params.categoryName} spot opened up in ${params.city} — claim it`,
    layout(
      'A spot opened up for you',
      `<p style="margin:0 0 8px;">Good news, ${params.businessName} — a ${params.categoryName} spot in ${params.city}, ${params.state} is open, and you're next on the waitlist.</p>
       <p style="margin:0 0 8px; padding:12px; background:#fafafa; border-radius:8px;">Claim it by <strong>${params.expiresAt.toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' })}</strong> or it goes to the next pro in line.</p>`,
      url,
      'Claim your spot',
    ),
  );
}

export async function sendAdminErrorAlertEmail(params: { to: string; source: string; message: string }) {
  const url = `${origin()}/admin/errors`;
  await sendEmail(
    params.to,
    `[Repair Bee] Error in ${params.source}`,
    layout(
      'Something threw an error',
      `<p style="margin:0 0 8px;"><strong>${params.source}</strong></p>
       <p style="margin:0; font-family: monospace; font-size:13px; color:#52525b;">${params.message}</p>`,
      url,
      'View error log',
    ),
  );
}

export async function sendMarketRequestEmail(params: {
  to: string;
  name: string;
  email: string;
  phone: string | null;
  zip: string;
  cityLabel: string | null;
}) {
  await sendEmail(
    params.to,
    `New market request: ${params.cityLabel ?? params.zip}`,
    layout(
      'Someone wants Repair Bee in their city',
      `<p style="margin:0 0 8px;"><strong>${params.name}</strong> (${params.email}${params.phone ? `, ${params.phone}` : ''})</p>
       <p style="margin:0;">Zip: ${params.zip}${params.cityLabel ? ` &middot; Area: ${params.cityLabel}` : ''}</p>`,
      `${origin()}/admin`,
      'Open admin',
    ),
  );
}

export async function sendRefundIssuedEmail(params: { to: string; amountCents: number }) {
  await sendEmail(
    params.to,
    'A refund has been issued to your card',
    layout(
      'Refund issued',
      `<p style="margin:0 0 8px;">We've issued a refund of <strong>${formatCents(params.amountCents)}</strong> to the card on file.</p>
       <p style="margin:0;">It can take 5-10 business days to show up on your statement, depending on your bank.</p>`,
      `${origin()}/dashboard/pro/receipts`,
      'View receipts',
    ),
  );
}

export async function sendNewProPendingEmail(params: { to: string; businessName: string }) {
  const url = `${origin()}/admin/pros`;
  await sendEmail(
    params.to,
    `New pro awaiting verification: ${params.businessName}`,
    layout(
      'A new pro profile needs review',
      `<p style="margin:0;"><strong>${params.businessName}</strong> just created a pro profile and is waiting on verification before they can subscribe.</p>`,
      url,
      'Review pros',
    ),
  );
}

// Distinct from sendNewProPendingEmail — this one needs no action. Sent
// instead of it when every category the pro picked is auto-approvable (see
// api/pro-profile/route.ts), so the subject line and copy don't put it in
// front of an admin as something waiting on them.
export async function sendNewProAutoApprovedEmail(params: { to: string; businessName: string; categoryNames: string[] }) {
  const url = `${origin()}/admin/pros`;
  await sendEmail(
    params.to,
    `${params.businessName} just joined (auto-approved)`,
    layout(
      'A new pro auto-approved',
      `<p style="margin:0;"><strong>${params.businessName}</strong> just created a pro profile in ${params.categoryNames.join(', ')} — every category they picked is auto-approvable, so they're already live. No action needed, but worth a spot-check if you have a moment.</p>`,
      url,
      'View pros',
    ),
  );
}

export async function sendRoleChangedEmail(params: {
  to: string;
  name: string;
  newRole: 'CUSTOMER' | 'PRO' | 'INSPECTOR';
}) {
  const roleConfig = {
    CUSTOMER: { url: `${origin()}/dashboard/customer`, label: 'customer', cta: 'Go to your dashboard' },
    PRO: { url: `${origin()}/dashboard/pro`, label: 'pro', cta: 'Set up your pro profile' },
    INSPECTOR: { url: `${origin()}/dashboard/inspector`, label: 'inspector', cta: 'Set up your inspector profile' },
  }[params.newRole];

  await sendEmail(
    params.to,
    'Your Repair Bee account type has changed',
    layout(
      'Your account type has changed',
      `<p style="margin:0 0 8px;">Hi ${params.name},</p>
       <p style="margin:0 0 8px;">Our team updated your Repair Bee account to a <strong>${roleConfig.label}</strong> account.</p>
       <p style="margin:0;">Please take a moment to review your profile and add any information relevant to your new account type.</p>`,
      roleConfig.url,
      roleConfig.cta,
    ),
  );
}

// Pre-launch messaging for the public invite email -- remove this (and its
// one call site below) once we're past launch; it's written to go stale
// safely either way, since it stops appearing on its own after the cutoff.
const LAUNCH_ANNOUNCEMENT_CUTOFF = new Date('2027-01-01T00:00:00Z');

export async function sendPublicInviteEmail(params: {
  to: string;
  inviteeName: string;
  role: 'CUSTOMER' | 'PRO' | 'INSPECTOR';
  inviterName: string | null;
}) {
  const roleConfig = {
    CUSTOMER: {
      url: `${origin()}/signup?role=CUSTOMER`,
      label: 'Create your account',
      roleLabel: 'homeowner or real estate professional',
      blurb: 'post a repair request and get free, no-obligation quotes from vetted local pros',
    },
    PRO: {
      url: `${origin()}/pro/signup`,
      label: 'Sign up as a pro',
      roleLabel: 'repair pro',
      blurb:
        "browse real repair leads for free, and your very first quote is free too — $5 per quote (or a flat monthly subscription) after that, with no commissions ever",
    },
    INSPECTOR: {
      url: `${origin()}/inspector/signup`,
      label: 'Sign up as an inspector',
      roleLabel: 'home inspector',
      blurb: 'get a free referral link for your clients and recommend the contractors you already trust',
    },
  }[params.role];

  const intro = params.inviterName
    ? `<strong>${params.inviterName}</strong> invited you`
    : "You've been invited";

  // Called out for CUSTOMER/PRO specifically -- the two sides of the actual
  // marketplace transaction, where knowing the launch date changes the
  // reader's urgency to sign up now vs. later. Skipped for INSPECTOR, whose
  // invite is about a referral link, not being ready for day-one demand.
  const launchNotice =
    params.role !== 'INSPECTOR' && new Date() < LAUNCH_ANNOUNCEMENT_CUTOFF
      ? `<p style="margin:8px 0 0;">We're officially launching January 1, 2027 — sign up now so you're all set when we open.</p>`
      : '';

  await sendEmail(
    params.to,
    params.inviterName ? `${params.inviterName} invited you to join Repair Bee` : "You've been invited to join Repair Bee",
    layout(
      "You've been invited to Repair Bee",
      `<p style="margin:0 0 8px;">Hi ${params.inviteeName},</p>
       <p style="margin:0 0 8px;">${intro} to join Repair Bee, a marketplace that connects homeowners, real estate professionals, home inspectors, and repair contractors.</p>
       <p style="margin:0;">As a ${roleConfig.roleLabel}, you'll be able to ${roleConfig.blurb}.</p>${launchNotice}
       ${videoThumbnail(params.role === 'PRO' ? 'pro' : 'customer')}`,
      roleConfig.url,
      roleConfig.label,
    ),
  );
}

export async function sendPreferredContractorInviteEmail(params: {
  to: string;
  contractorName: string;
  recommenderName: string;
  recommenderType: 'inspector' | 'customer';
}) {
  const url = `${origin()}/pro/signup`;
  const context =
    params.recommenderType === 'inspector'
      ? 'a home inspector they work with'
      : 'a homeowner or agent they worked with';
  await sendEmail(
    params.to,
    `${params.recommenderName} recommended you join Repair Bee`,
    layout(
      "You've been recommended",
      `<p style="margin:0 0 8px;">Hi ${params.contractorName},</p>
       <p style="margin:0 0 8px;"><strong>${params.recommenderName}</strong> — ${context} — recommended you join Repair Bee, a marketplace that matches local homeowners with repair pros.</p>
       <p style="margin:0;">Browse real leads for free, and pay only when you send a quote. No commissions, ever.</p>`,
      url,
      'Sign up as a pro',
    ),
  );
}

// Follow-up for a contractor a real estate agent recommended who hasn't
// signed up yet -- distinct from sendPreferredContractorInviteEmail (the
// one-time email sent at recommendation time), this is an admin-triggered
// reminder for contractors still sitting on an open invite.
export async function sendPreferredContractorReminderEmail(params: {
  to: string;
  contractorName: string;
  recommenderName: string;
}) {
  const url = `${origin()}/pro/signup`;
  await sendEmail(
    params.to,
    `Still interested in joining Repair Bee, ${params.contractorName}?`,
    layout(
      'A quick reminder',
      `<p style="margin:0 0 8px;">Hi ${params.contractorName},</p>
       <p style="margin:0 0 8px;"><strong>${params.recommenderName}</strong> — a real estate agent on Repair Bee — recommended you a little while back, but it looks like you haven't joined yet.</p>
       <p style="margin:0;">It's free to browse leads near you, and you only pay a small fee when you choose to send a quote. No commissions, ever. Setup takes a few minutes.</p>`,
      url,
      'Sign up as a pro',
    ),
  );
}

export async function sendBookingCancelledEmail(params: {
  to: string;
  requestTitle: string;
  cancelledByLabel: string;
  reason: string | null;
  requestId: string;
}) {
  const url = `${origin()}/requests/${params.requestId}`;
  await sendEmail(
    params.to,
    `Booking cancelled — "${params.requestTitle}"`,
    layout(
      'A booking was cancelled',
      `<p style="margin:0 0 8px;">${params.cancelledByLabel} cancelled the booking for <strong>${params.requestTitle}</strong>.</p>
       ${params.reason ? `<p style="margin:0; padding:12px; background:#fafafa; border-radius:8px;">"${params.reason}"</p>` : ''}`,
      url,
      'View details',
    ),
  );
}

export async function sendSupportMessageEmail(params: {
  name: string | null;
  email: string;
  message: string;
}) {
  const url = `${origin()}/admin/support`;
  const fromLabel = params.name ? `${params.name} (${params.email})` : params.email;
  await sendEmail(
    SUPPORT_EMAIL,
    `New support message from ${fromLabel}`,
    layout(
      'New support message',
      `<p style="margin:0 0 8px;">From <strong>${fromLabel}</strong>:</p>
       <p style="margin:0; padding:12px; background:#fafafa; border-radius:8px; white-space:pre-wrap;">${params.message}</p>`,
      url,
      'View in admin',
    ),
    undefined,
    params.email,
  );
}

export async function sendSupportConfirmationEmail(params: { to: string; name: string | null }) {
  await sendEmail(
    params.to,
    'We got your message',
    layout(
      'We got your message',
      `<p style="margin:0 0 8px;">Hi ${params.name || 'there'},</p>
       <p style="margin:0;">Thanks for reaching out to Repair Bee support — we got your message and will get back to you soon, usually within a day or two.</p>`,
      origin(),
      'Back to Repair Bee',
    ),
  );
}

// Fires once, right when a booking is marked COMPLETED (see
// api/bookings/[id]/complete/route.ts) — never on a mere quote or on a
// booking that's merely scheduled, so a pro who never actually got the job
// never triggers this for the customer.
export async function sendReviewRequestEmail(params: {
  to: string;
  requestTitle: string;
  businessName: string;
  requestId: string;
}) {
  const url = `${origin()}/requests/${params.requestId}`;
  await sendEmail(
    params.to,
    `How did it go with ${params.businessName}?`,
    layout(
      'How did it go?',
      `<p style="margin:0 0 14px;"><strong>${params.businessName}</strong> marked "${params.requestTitle}" as complete. Mind leaving a quick review? It takes under a minute and helps other homeowners pick a pro with confidence.</p>`,
      url,
      'Leave a review',
    ),
  );
}

// Fires once per referred pro, the moment they're verified (see
// api/admin/pros/[id]/verify/route.ts) — never for a pro who signed up
// without a referral link, and never twice for the same referral.
export async function sendReferralRewardEmail(params: {
  to: string;
  referredBusinessName: string;
  rewardDescription: string;
}) {
  const url = `${origin()}/dashboard/pro`;
  await sendEmail(
    params.to,
    `You earned a referral reward — ${params.referredBusinessName} is verified`,
    layout(
      'Your referral paid off',
      `<p style="margin:0 0 14px;"><strong>${params.referredBusinessName}</strong>, the pro you referred, just got verified on Repair Bee.</p>
       <p style="margin:0;">As a thank-you, ${params.rewardDescription}. Keep sharing your referral link from your dashboard — there's no limit to how many times this can add up.</p>`,
      url,
      'View your dashboard',
    ),
  );
}

export interface DocumentEngagementRow {
  title: string;
  categoryName: string;
  status: string;
  quoteCount: number;
  quoteAmounts: string[];
}

export async function sendDocumentEngagementReportEmail(params: {
  to: string;
  originalFilename: string;
  customerName: string;
  address: string;
  totalExtracted: number;
  totalQuotes: number;
  itemsWithNoQuotes: number;
  rows: DocumentEngagementRow[];
}) {
  const url = `${origin()}/admin/requests`;
  const tableRows = params.rows
    .map(
      (r) => `<tr>
        <td style="padding:8px 10px;border-bottom:1px solid #f0f0f0;vertical-align:top;">${r.title}</td>
        <td style="padding:8px 10px;border-bottom:1px solid #f0f0f0;vertical-align:top;">${r.categoryName}</td>
        <td style="padding:8px 10px;border-bottom:1px solid #f0f0f0;vertical-align:top;">${r.status}</td>
        <td style="padding:8px 10px;border-bottom:1px solid #f0f0f0;vertical-align:top;">${r.quoteCount}${r.quoteAmounts.length ? ` (${r.quoteAmounts.join(', ')})` : ''}</td>
      </tr>`,
    )
    .join('');

  await sendEmail(
    params.to,
    `24h check-in: ${params.rows.length} request(s) from ${params.originalFilename}`,
    layout(
      '24-hour activity check-in',
      `<p style="margin:0 0 14px;">
         <strong>${params.customerName}</strong> submitted <strong>${params.rows.length}</strong> of ${params.totalExtracted} extracted item(s) from <strong>${params.originalFilename}</strong> (${params.address}) about a day ago.
         So far: <strong>${params.totalQuotes}</strong> quote${params.totalQuotes === 1 ? '' : 's'} total, and <strong>${params.itemsWithNoQuotes}</strong> item${params.itemsWithNoQuotes === 1 ? '' : 's'} with none yet.
       </p>
       <table style="width:100%;border-collapse:collapse;font-size:13px;">
         <thead>
           <tr style="text-align:left;color:#71717a;">
             <th style="padding:6px 10px;border-bottom:2px solid #e4e4e7;">Item</th>
             <th style="padding:6px 10px;border-bottom:2px solid #e4e4e7;">Trade</th>
             <th style="padding:6px 10px;border-bottom:2px solid #e4e4e7;">Status</th>
             <th style="padding:6px 10px;border-bottom:2px solid #e4e4e7;">Quotes</th>
           </tr>
         </thead>
         <tbody>${tableRows}</tbody>
       </table>`,
      url,
      'View all requests',
      640,
    ),
  );
}
