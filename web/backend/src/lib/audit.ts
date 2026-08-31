import type { AuditSource } from "@prisma/client";
import { prisma } from "./prisma.js";
import { redactSecrets } from "@eternal-forest/shared";

export async function audit(opts: {
  actorId?: string | null;
  actorName: string;
  action: string;
  target?: string | null;
  reason?: string | null;
  source: AuditSource;
  metadata?: unknown;
}) {
  const metadata = opts.metadata ? redactSecrets(opts.metadata) : undefined;
  await prisma.auditLog.create({
    data: {
      actorId: opts.actorId ?? undefined,
      actorName: opts.actorName,
      action: opts.action,
      target: opts.target ?? undefined,
      reason: opts.reason ?? undefined,
      source: opts.source,
      metadata: metadata as object | undefined
    }
  });
}
