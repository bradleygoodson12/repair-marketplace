import { uploadPresigned } from '@vercel/blob/client';

import { sanitizeFilename } from '@/lib/filename';

// Shared by every upload-UI component (PhotoUploader, DocumentUploader,
// MultiFileUploader, PortfolioPhotoUploader, LogoUploader). Uploads go
// straight from the browser to Vercel Blob storage (api/upload/route.ts only
// issues a short-lived, scoped token — it never receives the file itself),
// which is what lets a file be considerably larger than the ~4.5MB a Vercel
// Function's own request body can hold: a file that size, sent through a
// function instead, gets rejected by the *platform* before our own code (or
// its matching "File is too large" check) ever runs, with a plain-text error
// page in place of JSON — which is what used to make an oversized upload
// fail with a cryptic "Unexpected token... is not valid JSON" instead of a
// message anyone could act on.
export const MAX_UPLOAD_BYTES = 20 * 1024 * 1024; // keep in sync with api/upload/route.ts
export const MAX_UPLOAD_MB = MAX_UPLOAD_BYTES / (1024 * 1024);

// Mirrors the old server-side prefix convention (api/upload/route.ts used to
// pick this same prefix from the file's content-type) — now chosen
// client-side since the pathname is what tells the token route which kind
// of upload this is (see PDF_PATH_PREFIX there).
const PDF_PATH_PREFIX = 'repair-docs';
const IMAGE_PATH_PREFIX = 'photos';

export async function uploadFile(file: File): Promise<string> {
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error(`"${file.name}" is too large (max ${MAX_UPLOAD_MB}MB).`);
  }

  const prefix = file.type === 'application/pdf' ? PDF_PATH_PREFIX : IMAGE_PATH_PREFIX;
  const pathname = `${prefix}/${sanitizeFilename(file.name)}`;

  try {
    const blob = await uploadPresigned(pathname, file, {
      access: 'public',
      handleUploadUrl: '/api/upload',
    });
    return blob.url;
  } catch (error) {
    throw new Error(error instanceof Error ? error.message : `Could not upload "${file.name}".`);
  }
}
