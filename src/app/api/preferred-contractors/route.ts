import { getServerSession } from 'next-auth';
import { NextResponse, after } from 'next/server';
import { z } from 'zod';

import { authOptions } from '@/lib/auth';
import { sendPreferredContractorInviteEmail } from '@/lib/email';
import { prisma } from '@/lib/prisma';

const schema = z.object({
  contractorName: z.string().trim().min(1),
  contractorEmail: z.string().trim().toLowerCase().email(),
  contractorPhone: z.string().trim().optional(),
  categoryId: z.string().optional(),
});

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user) return NextResponse.json({ error: 'Not authenticated.' }, { status: 401 });
  if (session.user.role !== 'CUSTOMER' && session.user.role !== 'INSPECTOR') {
    return NextResponse.json({ error: 'Only customers and inspectors can recommend a contractor.' }, { status: 403 });
  }

  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  const { contractorName, contractorEmail, contractorPhone, categoryId } = parsed.data;

  if (categoryId) {
    const category = await prisma.category.findUnique({ where: { id: categoryId } });
    if (!category) return NextResponse.json({ error: 'Invalid category.' }, { status: 400 });
  }

  let submittedByUserId: string | null = null;
  let submittedByInspectorId: string | null = null;
  let recommenderName: string;
  const recommenderType: 'inspector' | 'customer' = session.user.role === 'INSPECTOR' ? 'inspector' : 'customer';

  if (session.user.role === 'INSPECTOR') {
    const inspector = await prisma.inspectorPartner.findUnique({ where: { userId: session.user.id } });
    if (!inspector) {
      return NextResponse.json({ error: 'Complete your inspector profile first.' }, { status: 403 });
    }
    submittedByInspectorId = inspector.id;
    recommenderName = inspector.companyName;
  } else {
    submittedByUserId = session.user.id;
    recommenderName = session.user.name ?? 'A Repair Bee customer';
  }

  const contractor = await prisma.preferredContractor.create({
    data: {
      submittedByUserId,
      submittedByInspectorId,
      contractorName,
      contractorEmail,
      contractorPhone: contractorPhone || null,
      categoryId: categoryId || null,
    },
  });

  after(() =>
    sendPreferredContractorInviteEmail({
      to: contractorEmail,
      contractorName,
      recommenderName,
      recommenderType,
    }),
  );

  return NextResponse.json({ id: contractor.id });
}
