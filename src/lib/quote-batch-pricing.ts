import { FOLLOWUP_QUOTE_PRICE_CENTS, QUOTE_PRICE_CENTS } from '@/lib/pricing';
import { prisma } from '@/lib/prisma';

// A request created from a repair-document line item (see schema comment on
// ServiceRequest.repairLineItem) traces back to the document it came from
// via RepairLineItem.repairDocumentId. A standalone request (posted directly,
// not from a document) has no RepairLineItem at all, so it's never eligible
// for the discount — there's no "batch" for it to be the 2nd+ quote in.
//
// Shared by the quote-submission route (to decide what to actually charge)
// and the request detail page (to show the pro the right amount before they
// pay), so the two can never disagree about the price.
export async function getQuoteBasePriceCents(proProfileId: string, requestId: string): Promise<number> {
  const repairLineItem = await prisma.repairLineItem.findUnique({
    where: { serviceRequestId: requestId },
    select: { repairDocumentId: true },
  });
  if (!repairLineItem) return QUOTE_PRICE_CENTS;

  // Any other quote this pro has already sent into the same upload — status
  // doesn't matter (even a since-declined one means the discounted price
  // already applies, since the pro already paid the full fee once for this
  // upload).
  const priorQuoteInBatch = await prisma.quote.findFirst({
    where: {
      proProfileId,
      requestId: { not: requestId },
      request: { repairLineItem: { repairDocumentId: repairLineItem.repairDocumentId } },
    },
  });

  return priorQuoteInBatch ? FOLLOWUP_QUOTE_PRICE_CENTS : QUOTE_PRICE_CENTS;
}
