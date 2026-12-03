import { put } from '@vercel/blob';
import { extractImages, getDocumentProxy } from 'unpdf';

// Extracted images at or below this on either dimension are almost always a
// report's own chrome (a logo, a bullet icon, a decorative rule) rather than
// an actual inspection photo -- skip them so they never get attached to a
// repair item in place of (or alongside) a real photo.
const MIN_PHOTO_DIMENSION_PX = 150;

export interface PagePhoto {
  /** PNG bytes, ready to upload as-is. */
  data: Uint8Array;
  /** This photo's 0-indexed position, top to bottom, among photos on its page. */
  indexOnPage: number;
}

/**
 * Extracts the real embedded photos (not a screenshot of the whole page) from
 * each of the given 1-indexed page numbers of a PDF, keyed by page number.
 * Pages with no qualifying photo are simply absent from the result -- never
 * an error, since plenty of findings in a real report have no photo at all.
 */
export async function extractPagePhotos(pdfBytes: ArrayBuffer, pageNumbers: number[]): Promise<Map<number, PagePhoto[]>> {
  const result = new Map<number, PagePhoto[]>();
  if (pageNumbers.length === 0) return result;

  const proxy = await getDocumentProxy(new Uint8Array(pdfBytes));
  const uniquePages = [...new Set(pageNumbers)];

  for (const pageNumber of uniquePages) {
    const images = await extractImages(proxy, pageNumber, { format: 'png' });
    const qualifying = images
      .filter((img) => img.width >= MIN_PHOTO_DIMENSION_PX && img.height >= MIN_PHOTO_DIMENSION_PX)
      // Reading order: PDF user space has its origin at the bottom-left, so
      // a higher `bounds.y` is higher up the visible page -- descending y is
      // top-to-bottom.
      .sort((a, b) => b.bounds.y - a.bounds.y);

    if (qualifying.length > 0) {
      result.set(
        pageNumber,
        qualifying.map((img, indexOnPage) => ({ data: img.data, indexOnPage })),
      );
    }
  }

  return result;
}

/** Uploads one extracted photo to blob storage and returns its public URL. */
export async function uploadExtractedPhoto(documentId: string, pageNumber: number, indexOnPage: number, png: Uint8Array): Promise<string> {
  const blob = await put(`repair-docs/${documentId}/page-${pageNumber}-photo-${indexOnPage}.png`, Buffer.from(png), {
    access: 'public',
    addRandomSuffix: true,
    contentType: 'image/png',
    token: process.env.BLOB_READ_WRITE_TOKEN,
  });
  return blob.url;
}
