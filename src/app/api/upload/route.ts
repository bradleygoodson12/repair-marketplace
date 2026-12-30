import { put } from '@vercel/blob';
import { getServerSession } from 'next-auth';
import { NextResponse } from 'next/server';

import { authOptions } from '@/lib/auth';
import { sanitizeFilename } from '@/lib/filename';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { MAX_UPLOAD_BYTES, MAX_UPLOAD_MB } from '@/lib/upload-file';
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const PDF_TYPE = 'application/pdf';

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);

  const formData = await request.formData();
  const file = formData.get('file');
  if (!(file instanceof File)) {
    return NextResponse.json({ error: 'No file provided.' }, { status: 400 });
  }

  const isPdf = file.type === PDF_TYPE;
  if (isPdf && !session?.user) {
    return NextResponse.json({ error: 'Not authenticated.' }, { status: 401 });
  }

  // Signed-out callers only reach this from the guest job-request form
  // (photos only — never a PDF, and never the repair-document/license-style
  // uploads elsewhere, which all require a session). Rate-limited by IP
  // since there's no account to key off of. Checked only now that the PDF
  // rejection above has already run, so a guest spamming PDF attempts can't
  // burn through their legitimate photo-upload quota on requests that were
  // always going to be rejected anyway.
  if (!session?.user) {
    const allowed = await checkRateLimit(`upload:guest:${getClientIp(request)}`, 20, 60 * 60 * 1000);
    if (!allowed) {
      return NextResponse.json({ error: 'Too many uploads. Try again in a bit.' }, { status: 429 });
    }
  }

  const allowedTypes = isPdf ? [PDF_TYPE] : IMAGE_TYPES;
  if (!allowedTypes.includes(file.type)) {
    return NextResponse.json({ error: 'Unsupported file type.' }, { status: 400 });
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return NextResponse.json({ error: `File is too large (max ${MAX_UPLOAD_MB}MB).` }, { status: 400 });
  }

  const prefix = isPdf ? 'repair-docs' : 'photos';
  const filename = sanitizeFilename(file.name);

  try {
    const blob = await put(`${prefix}/${filename}`, file, {
      access: 'public',
      addRandomSuffix: true,
      contentType: file.type,
      token: process.env.BLOB_READ_WRITE_TOKEN,
    });
    return NextResponse.json({ url: blob.url });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Upload failed.' },
      { status: 502 },
    );
  }
}
