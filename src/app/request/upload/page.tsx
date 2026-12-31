import { getServerSession } from 'next-auth';

import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { UploadRepairDocumentForm } from './upload-form';

export default async function UploadRepairDocumentPage({
  searchParams,
}: {
  searchParams: Promise<{ ref?: string }>;
}) {
  const { ref } = await searchParams;

  // A signed-out visitor is a guest, which is allowed — they start by
  // identifying themselves (see api/guest-session), which logs them
  // straight into this browser so the rest of the flow (upload, review,
  // submit) runs exactly like it does for anyone already signed in. A
  // logged-in non-customer (pro/inspector/admin) can use this too, same as
  // /request/new — api/repair-documents only requires a session, not a
  // particular role.
  const session = await getServerSession(authOptions);

  // Dropped silently rather than erroring — a stale or mistyped ref should
  // never block someone from uploading their report.
  const inspector = ref ? await prisma.inspectorPartner.findUnique({ where: { slug: ref, active: true } }) : null;

  return <UploadRepairDocumentForm inspectorRef={inspector?.slug ?? null} isGuest={!session?.user} />;
}
