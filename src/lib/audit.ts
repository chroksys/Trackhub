import { prisma } from './prisma';

export async function logAudit(params: {
  actorId?: string | null;
  actorEmail: string;
  action: string;
  entityType: string;
  entityId?: string;
  details?: string;
}) {
  try {
    await prisma.auditLog.create({
      data: {
        actorId: params.actorId || null,
        actorEmail: params.actorEmail,
        action: params.action,
        entityType: params.entityType,
        entityId: params.entityId || '',
        details: params.details || '',
      },
    });
  } catch {
    // Non-blocking audit logging
  }
}
