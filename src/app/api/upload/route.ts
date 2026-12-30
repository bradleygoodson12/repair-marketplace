import { issueSignedToken } from '@vercel/blob';
import { handleUploadPresigned, type HandleUploadPresignedBody } from '@vercel/blob/client';
import { getServerSession } from 'next-auth';
import { NextResponse } from 'next/server';

import { authOptions } from '@/lib/auth';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { MAX_UPLOAD_BYTES } from '@/lib/upload-file';

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const PDF_TYPE = 'application/pdf';
// Matches the prefix the client puts on a PDF's requested pathname (see
// lib/upload-file.ts) — the only signal available here to tell a PDF
// upload from an image one, since the client picks its own pathname and
// this callback runs before Vercel Blob has actually received any file
// bytes (or their real content-type) to inspect.
const PDF_PATH_PREFIX = 'repair-docs/';

// A direct client-to-Blob upload (see lib/upload-file.ts): the browser never
// sends the file through this route at all, it only asks here for a
// short-lived, scoped upload token. That's what lets a file be larger than
// the ~4.5MB a Vercel Function's own request body can hold — the bytes never
// pass through a function.
//
// Uses the presigned-URL flow (handleUploadPresigned/issueSignedToken), not
// handleUpload/onBeforeGenerateToken: this project's Blob store is connected
// via OIDC in production, and handleUpload's client-token flow only resolves
// a static BLOB_READ_WRITE_TOKEN, which OIDC-connected stores don't have —
// it fails there with "Vercel Blob: Failed to retrieve the client token".
// issueSignedToken supports OIDC. handleUploadPresigned also requires
// BLOB_WEBHOOK_PUBLIC_KEY (already set in this project's env vars), even
// though we don't use onUploadCompleted here.
export async function POST(request: Request) {
  const body = (await request.json()) as HandleUploadPresignedBody;

  try {
    const jsonResponse = await handleUploadPresigned({
      body,
      request,
      getSignedToken: async (pathname) => {
        const session = await getServerSession(authOptions);
        const isPdf = pathname.startsWith(PDF_PATH_PREFIX);

        if (isPdf && !session?.user) {
          throw new Error('Not authenticated.');
        }

        // Signed-out callers only reach this from the guest job-request form
        // (photos only — never a PDF, and never the repair-document/license-
        // style uploads elsewhere, which all require a session). Rate-limited
        // by IP since there's no account to key off of. Checked only now
        // that the PDF rejection above has already run, so a guest spamming
        // PDF attempts can't burn through their legitimate photo-upload
        // quota on requests that were always going to be rejected anyway.
        if (!session?.user) {
          const allowed = await checkRateLimit(`upload:guest:${getClientIp(request)}`, 20, 60 * 60 * 1000);
          if (!allowed) {
            throw new Error('Too many uploads. Try again in a bit.');
          }
        }

        const token = await issueSignedToken({
          pathname,
          operations: ['put'],
          allowedContentTypes: isPdf ? [PDF_TYPE] : IMAGE_TYPES,
          maximumSizeInBytes: MAX_UPLOAD_BYTES,
          validUntil: Date.now() + 60_000,
        });

        return { token, urlOptions: { addRandomSuffix: true } };
      },
    });

    return NextResponse.json(jsonResponse);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Upload failed.' },
      // Vercel Blob does not retry this webhook on a 400 response; it
      // retries up to 5 times on 429/500/502/503/504 — 400 is correct here
      // since every failure above is a permanent rejection (bad auth, rate
      // limit, disallowed type), never something worth retrying.
      { status: 400 },
    );
  }
}
