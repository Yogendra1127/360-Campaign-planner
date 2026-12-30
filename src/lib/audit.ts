import crypto from "node:crypto";
import type { AuditAction, AuditEvent, DemoUser, EdmoDatabase } from "@/types/domain";

export function recordAudit(
  db: EdmoDatabase,
  params: {
    user: DemoUser;
    action: AuditAction;
    entityType: AuditEvent["entityType"];
    entityId: string;
    campaignId?: string;
    campaignTitle?: string;
    details: string;
    metadata?: Record<string, unknown>;
  }
): AuditEvent {
  const event: AuditEvent = {
    id: `aud-${crypto.randomUUID().slice(0, 12)}`,
    timestamp: new Date().toISOString(),
    user: {
      id: params.user.id,
      name: params.user.name,
      email: params.user.email,
      role: params.user.role,
    },
    action: params.action,
    entityType: params.entityType,
    entityId: params.entityId,
    campaignId: params.campaignId,
    campaignTitle: params.campaignTitle,
    details: params.details,
    metadata: params.metadata,
  };
  db.auditLog.unshift(event);
  return event;
}
