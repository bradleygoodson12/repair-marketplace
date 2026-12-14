import { createHash } from 'crypto';

import { put } from '@vercel/blob';
import sharp from 'sharp';
import { extractImages, getDocumentProxy } from 'unpdf';

// Extracted images at or below this on either dimension are almost always a
// report's own chrome (a logo, a bullet icon, a decorative rule) rather than
// an actual inspection photo -- skip them so they never get attached to a
// repair item in place of (or alongside) a real photo.
const MIN_PHOTO_DIMENSION_PX = 150;

// Below this per-channel standard deviation, an image reads as a flat fill
// (a background panel, a watermark, an image mask's solid paint color)
// rather than actual photo content, which always has some texture/variance.
// Better to attach nothing than something that isn't really a photo of the
// repair at all.
const MIN_COLOR_STDDEV = 10;

// Above this, one single (quantized) color covers too much of the image for
// it to be a real photo. Confirmed against two real reports (64 pages, every
// embedded image checked): a flat-background diagram or icon has one
// dominant fill color covering 70-90%+ of the frame; the single highest
// value found on any genuine inspection photo across both reports was ~21%.
// 0.40 sits with roughly 2x margin on both sides of that gap. A "busy"
// diagram with little blank background (no single dominant color) can still
// slip through -- a real but rarer case accepted deliberately, since pushing
// the threshold down to also catch it would erode the safety margin against
// real photos, and losing a genuine defect photo is a worse failure than
// occasionally keeping one harmless diagram alongside it.
const MAX_COLOR_DOMINANCE = 0.4;

export interface PagePhoto {
  /** PNG bytes, ready to upload as-is. */
  data: Uint8Array;
  /** This photo's 0-indexed position, top to bottom, among photos on its page. */
  indexOnPage: number;
}

/**
 * True if sampled pixels vary enough, with no single color dominating the
 * frame, to look like a real photo rather than a flat fill or a flat-filled
 * icon/diagram.
 */
function looksLikeRealPhoto(rgba: Uint8Array, width: number, height: number): boolean {
  const totalPixels = width * height;
  const sampleCount = Math.min(2000, totalPixels);
  const stride = Math.max(1, Math.floor(totalPixels / sampleCount));

  let sumR = 0;
  let sumG = 0;
  let sumB = 0;
  let sumSqR = 0;
  let sumSqG = 0;
  let sumSqB = 0;
  let n = 0;
  const colorCounts = new Map<number, number>();

  for (let pixelIndex = 0; pixelIndex < totalPixels; pixelIndex += stride) {
    const offset = pixelIndex * 4;
    const r = rgba[offset];
    const g = rgba[offset + 1];
    const b = rgba[offset + 2];
    sumR += r;
    sumG += g;
    sumB += b;
    sumSqR += r * r;
    sumSqG += g * g;
    sumSqB += b * b;
    n++;
    // Quantized to 32 levels/channel -- coarse enough that a diagram's flat
    // fill (and its anti-aliased edge pixels) collapse into the same bucket,
    // without being so coarse that a real photo's natural tones do too.
    const key = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
    colorCounts.set(key, (colorCounts.get(key) ?? 0) + 1);
  }
  if (n === 0) return false;

  const stddev = (sum: number, sumSq: number) => Math.sqrt(Math.max(0, sumSq / n - (sum / n) ** 2));
  const maxStddev = Math.max(stddev(sumR, sumSqR), stddev(sumG, sumSqG), stddev(sumB, sumSqB));

  let maxColorCount = 0;
  for (const count of colorCounts.values()) maxColorCount = Math.max(maxColorCount, count);
  const dominance = maxColorCount / n;

  return maxStddev >= MIN_COLOR_STDDEV && dominance <= MAX_COLOR_DOMINANCE;
}

/** Content hash of an image's raw pixels, to spot the exact same image recurring elsewhere. */
function hashImageData(data: Uint8Array): string {
  return createHash('sha256').update(data).digest('hex');
}

/**
 * Extracts the real embedded photos (not a screenshot of the whole page) from
 * each of the given 1-indexed page numbers of a PDF, keyed by page number.
 * Pages with no qualifying photo are simply absent from the result -- never
 * an error, since plenty of findings in a real report have no photo at all.
 * Deliberately conservative: an image that's too small, too flat/uniform to
 * read as an actual photo, or that recurs elsewhere in the document (see
 * below), is dropped rather than risked -- better no photo on a repair
 * request than the wrong one.
 */
export async function extractPagePhotos(pdfBytes: ArrayBuffer, pageNumbers: number[]): Promise<Map<number, PagePhoto[]>> {
  const result = new Map<number, PagePhoto[]>();
  if (pageNumbers.length === 0) return result;

  const proxy = await getDocumentProxy(new Uint8Array(pdfBytes));
  const uniquePages = [...new Set(pageNumbers)];

  // A report's own template graphics -- a logo, a repeated watermark, or (as
  // confirmed against a real report) a status badge's icon rendered as a
  // raster image -- are byte-identical everywhere they appear, unlike an
  // actual inspection photo, which is never duplicated. Some of these are
  // large and high-contrast enough to otherwise pass the checks below (a
  // badge icon easily clears both the size and color-variance thresholds),
  // so size and variance alone aren't enough to screen them out. Scanning
  // every page up front -- not just the ones with a finding on them -- and
  // dropping anything that recurs catches these without needing to know
  // what they are. The one real tradeoff: a report that intentionally reuses
  // one genuine photo across two different findings loses it from both,
  // rather than guessing which finding it belongs to -- the same
  // conservative bias as the rest of this function.
  const hashCounts = new Map<string, number>();
  const imagesByPage = new Map<number, Awaited<ReturnType<typeof extractImages>>>();
  for (let pageNumber = 1; pageNumber <= proxy.numPages; pageNumber++) {
    const images = await extractImages(proxy, pageNumber, { format: 'rgba' });
    imagesByPage.set(pageNumber, images);
    for (const img of images) {
      if (img.width < MIN_PHOTO_DIMENSION_PX || img.height < MIN_PHOTO_DIMENSION_PX) continue;
      const hash = hashImageData(img.data);
      hashCounts.set(hash, (hashCounts.get(hash) ?? 0) + 1);
    }
  }

  for (const pageNumber of uniquePages) {
    const images = imagesByPage.get(pageNumber) ?? (await extractImages(proxy, pageNumber, { format: 'rgba' }));
    const bigEnough = images.filter((img) => img.width >= MIN_PHOTO_DIMENSION_PX && img.height >= MIN_PHOTO_DIMENSION_PX);

    const qualifying = [];
    for (const img of bigEnough) {
      if ((hashCounts.get(hashImageData(img.data)) ?? 0) > 1) continue;
      if (!looksLikeRealPhoto(img.data, img.width, img.height)) continue;
      const png = await sharp(img.data, { raw: { width: img.width, height: img.height, channels: 4 } })
        .png()
        .toBuffer();
      qualifying.push({ png, bounds: img.bounds });
    }

    // Reading order: PDF user space has its origin at the bottom-left, so a
    // higher `bounds.y` is higher up the visible page -- descending y is
    // top-to-bottom.
    qualifying.sort((a, b) => b.bounds.y - a.bounds.y);

    if (qualifying.length > 0) {
      result.set(
        pageNumber,
        qualifying.map((img, indexOnPage) => ({ data: img.png, indexOnPage })),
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
