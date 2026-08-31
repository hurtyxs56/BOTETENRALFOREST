import type { FastifyInstance } from "fastify";
import { TicketStatus } from "@prisma/client";
import { hasPermission, type WebRole as Role } from "@eternal-forest/shared";
import { prisma } from "../lib/prisma.js";
import { audit } from "../lib/audit.js";
import { requireAuth } from "../middleware/auth.js";
import { asRecord, asString, auditSource, fail, parseSkip, parseTake, staffActorId } from "../lib/http.js";

const STATUSES = new Set<string>(Object.values(TicketStatus));

function canManageTickets(role: Role, extraPerms: string[]) {
  return hasPermission(role, extraPerms, "tickets.manage");
}

export async function ticketsRoutes(app: FastifyInstance) {
  app.get("/tickets", async (req) => {
    const user = requireAuth(req);
    const query = req.query as { status?: string; take?: string; skip?: string };
    const take = parseTake(query.take, 50, 200);
    const skip = parseSkip(query.skip);
    const status = query.status && STATUSES.has(query.status) ? (query.status as TicketStatus) : undefined;
    const manage = canManageTickets(user.role as Role, user.extraPerms);
    const tickets = await prisma.ticket.findMany({
      where: {
        status,
        authorId: manage ? undefined : user.id
      },
      orderBy: { updatedAt: "desc" },
      take,
      skip,
      include: {
        author: { select: { id: true, discordName: true, discordAvatar: true, role: true } },
        assignee: { select: { id: true, discordName: true, discordAvatar: true, role: true } },
        _count: { select: { messages: true } }
      }
    });
    return { tickets };
  });

  app.post("/tickets", async (req) => {
    const user = requireAuth(req);
    const body = asRecord(req.body);
    const title = asString(body.title).trim().slice(0, 160);
    const category = asString(body.category, "ogolne").trim().slice(0, 40) || "ogolne";
    const content = asString(body.message || body.content).trim().slice(0, 4000);
    if (!title) fail(400, "Tytuł zgłoszenia jest wymagany");
    if (!content) fail(400, "Opisz problem w pierwszej wiadomości");
    const ticket = await prisma.ticket.create({
      data: {
        title,
        category,
        authorId: user.id,
        messages: {
          create: {
            authorId: user.id,
            content,
            fromStaff: user.role !== "USER"
          }
        }
      },
      include: { messages: true }
    });
    await audit({
      actorId: staffActorId(user),
      actorName: user.discordName,
      action: "TICKET_CREATE",
      target: String(ticket.number),
      source: auditSource(user)
    });
    return { ticket };
  });

  app.get("/tickets/:id", async (req) => {
    const user = requireAuth(req);
    const ticket = await prisma.ticket.findUnique({
      where: { id: (req.params as { id: string }).id },
      include: {
        author: { select: { id: true, discordName: true, discordAvatar: true, role: true } },
        assignee: { select: { id: true, discordName: true, discordAvatar: true, role: true } },
        messages: {
          orderBy: { createdAt: "asc" },
          include: { author: { select: { id: true, discordName: true, discordAvatar: true, role: true } } }
        }
      }
    });
    if (!ticket) fail(404, "Zgłoszenie nie istnieje");
    const manage = canManageTickets(user.role as Role, user.extraPerms);
    if (!manage && ticket.authorId !== user.id) fail(403, "Nie masz dostępu do tego zgłoszenia");
    return { ticket };
  });

  app.post("/tickets/:id/messages", async (req) => {
    const user = requireAuth(req);
    const content = asString(asRecord(req.body).content).trim().slice(0, 4000);
    if (!content) fail(400, "Wiadomość nie może być pusta");
    const ticket = await prisma.ticket.findUnique({ where: { id: (req.params as { id: string }).id } });
    if (!ticket) fail(404, "Zgłoszenie nie istnieje");
    const manage = canManageTickets(user.role as Role, user.extraPerms);
    if (!manage && ticket.authorId !== user.id) fail(403, "Nie masz dostępu do tego zgłoszenia");
    if (ticket.status === "CLOSED" && !manage) fail(400, "Zgłoszenie jest zamknięte");
    const fromStaff = manage && ticket.authorId !== user.id ? true : user.role !== "USER" && manage;
    const message = await prisma.ticketMessage.create({
      data: {
        ticketId: ticket.id,
        authorId: user.id,
        content,
        fromStaff
      }
    });
    await prisma.ticket.update({
      where: { id: ticket.id },
      data: {
        status: ticket.status === "CLOSED" ? "CLOSED" : fromStaff ? "PENDING" : "OPEN",
        updatedAt: new Date()
      }
    });
    return { message };
  });

  app.patch("/tickets/:id", async (req) => {
    const user = requireAuth(req);
    const body = asRecord(req.body);
    const ticket = await prisma.ticket.findUnique({ where: { id: (req.params as { id: string }).id } });
    if (!ticket) fail(404, "Zgłoszenie nie istnieje");
    const manage = canManageTickets(user.role as Role, user.extraPerms);
    if (!manage && ticket.authorId !== user.id) fail(403, "Nie masz dostępu do tego zgłoszenia");
    const statusRaw = asString(body.status);
    if (!statusRaw || !STATUSES.has(statusRaw)) fail(400, "Nieprawidłowy status zgłoszenia");
    const status = statusRaw as TicketStatus;
    if (!manage && status !== "CLOSED") fail(403, "Możesz tylko zamknąć własne zgłoszenie");
    const assigneeId = manage && typeof body.assigneeId === "string" ? body.assigneeId : undefined;
    const updated = await prisma.ticket.update({
      where: { id: ticket.id },
      data: {
        status,
        closedAt: status === "CLOSED" ? new Date() : null,
        assigneeId: assigneeId === "" ? null : assigneeId
      },
      include: {
        author: { select: { id: true, discordName: true } },
        assignee: { select: { id: true, discordName: true } }
      }
    });
    await audit({
      actorId: staffActorId(user),
      actorName: user.discordName,
      action: "TICKET_STATUS",
      target: String(ticket.number),
      source: auditSource(user),
      metadata: { status }
    });
    return { ticket: updated };
  });
}
