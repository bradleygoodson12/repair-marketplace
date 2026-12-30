// Shared by every upload-UI component (PhotoUploader, DocumentUploader,
// MultiFileUploader, PortfolioPhotoUploader, LogoUploader) so they can't
// drift out of sync on the two things that made this fragile before:
//
// 1. Nothing rejected an oversized file client-side, so it was sent to the
//    server regardless. A file large enough pushes the whole request over
//    the hosting platform's own request-size ceiling, which rejects it
//    before our /api/upload route ever runs — so the server's matching
//    "File is too large" check (api/upload/route.ts) never gets a chance to
//    produce its own clean error for that case.
// 2. The platform's rejection response is a plain-text/HTML error page, not
//    JSON. Every call site blindly called res.json() on it, which throws a
//    cryptic "Unexpected token '<', "<!DOCTYPE "... is not valid JSON" (or
//    similar) instead of a message anyone could act on.
export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024; // keep in sync with api/upload/route.ts
export const MAX_UPLOAD_MB = MAX_UPLOAD_BYTES / (1024 * 1024);

export async function uploadFile(file: File): Promise<string> {
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error(`"${file.name}" is too large (max ${MAX_UPLOAD_MB}MB).`);
  }

  const formData = new FormData();
  formData.append('file', file);
  const res = await fetch('/api/upload', { method: 'POST', body: formData });

  let data: { url?: string; error?: string } = {};
  try {
    data = await res.json();
  } catch {
    // Not JSON — almost always the hosting platform's own error page for a
    // request it rejected before our code ever ran, not something this
    // route itself produced.
  }

  if (!res.ok) {
    throw new Error(data.error || `Could not upload "${file.name}" (error ${res.status}).`);
  }
  if (!data.url) {
    throw new Error(`Could not upload "${file.name}".`);
  }
  return data.url;
}
