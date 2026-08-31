import type { FastifyInstance } from "fastify";
import { hasPermission, type WebRole as Role } from "@eternal-forest/shared";
import { prisma } from "../lib/prisma.js";
import { audit } from "../lib/audit.js";
import { config } from "../config.js";
import { bridge } from "../minecraft/bridge.js";
import { requireAuth, requirePermission } from "../middleware/auth.js";
import { asRecord, asString, auditSource, fail, parseSkip, parseTake, safeEqual, staffActorId } from "../lib/http.js";

function slugify(value: string) {
  return value
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .toLowerCase()
    .replace(/[_\s]+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 80);
}

async function deliverOrder(orderId: string, actorName: string, actorId?: string) {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: { product: true, user: { include: { link: true } } }
  });
  if (!order) fail(404, "Zamówienie nie istnieje");
  if (order.status === "DELIVERED") return order;
  if (order.status === "REFUNDED") fail(400, "Zamówienie zostało zwrócone");
  const nick = order.minecraftNick || order.user.link?.minecraftNick;
  if (!nick) fail(400, "Konto Minecraft nie jest połączone — nie można wydać produktu");
  const command = order.product.mcCommand.replaceAll("{player}", nick);
  try {
    await bridge.dispatchCommand(command);
  } catch (error) {
    await prisma.order.update({
      where: { id: order.id },
      data: { status: "FAILED" }
    });
    fail(503, error instanceof Error ? error.message : "Nie udało się wydać produktu na serwerze");
  }
  const updated = await prisma.order.update({
    where: { id: order.id },
    data: {
      status: "DELIVERED",
      minecraftNick: nick,
      deliveredAt: new Date()
    },
    include: { product: true }
  });
  await audit({
    actorId,
    actorName,
    action: "SHOP_DELIVER",
    target: order.id,
    source: "API",
    metadata: { productId: order.productId, nick }
  });
  return updated;
}

export async function shopRoutes(app: FastifyInstance) {
  app.get("/shop/products/all", { preHandler: requirePermission("shop.manage") }, async () => {
    const products = await prisma.product.findMany({ orderBy: [{ category: "asc" }, { name: "asc" }] });
    return { products };
  });

  app.post("/shop/products", { preHandler: requirePermission("shop.manage") }, async (req) => {
    const user = req.authUser!;
    const body = asRecord(req.body);
    const name = asString(body.name).trim();
    const description = asString(body.description).trim();
    const category = asString(body.category).trim();
    const mcCommand = asString(body.mcCommand).trim();
    const price = Number(body.price);
    if (!name || !description || !category || !mcCommand) fail(400, "Podaj nazwę, opis, kategorię i komendę MC");
    if (!Number.isFinite(price) || price < 0) fail(400, "Nieprawidłowa cena");
    const slug = asString(body.slug).trim() || slugify(name);
    if (!slug) fail(400, "Nieprawidłowy slug produktu");
    const product = await prisma.product.create({
      data: {
        name,
        slug,
        description,
        price,
        currency: asString(body.currency, "PLN").trim() || "PLN",
        imageUrl: asString(body.imageUrl).trim() || null,
        category,
        mcCommand,
        active: body.active !== false
      }
    });
    await audit({
      actorId: staffActorId(user),
      actorName: user.discordName,
      action: "SHOP_PRODUCT_CREATE",
      target: product.id,
      source: auditSource(user)
    });
    return { product };
  });

  app.patch("/shop/products/:id", { preHandler: requirePermission("shop.manage") }, async (req) => {
    const user = req.authUser!;
    const body = asRecord(req.body);
    const existing = await prisma.product.findUnique({ where: { id: (req.params as { id: string }).id } });
    if (!existing) fail(404, "Produkt nie istnieje");
    const price = body.price !== undefined ? Number(body.price) : undefined;
    if (price !== undefined && (!Number.isFinite(price) || price < 0)) fail(400, "Nieprawidłowa cena");
    const product = await prisma.product.update({
      where: { id: existing.id },
      data: {
        name: body.name !== undefined ? asString(body.name).trim() : undefined,
        slug: body.slug !== undefined ? asString(body.slug).trim() : undefined,
        description: body.description !== undefined ? asString(body.description).trim() : undefined,
        price,
        currency: body.currency !== undefined ? asString(body.currency).trim() : undefined,
        imageUrl: body.imageUrl !== undefined ? asString(body.imageUrl).trim() || null : undefined,
        category: body.category !== undefined ? asString(body.category).trim() : undefined,
        mcCommand: body.mcCommand !== undefined ? asString(body.mcCommand).trim() : undefined,
        active: typeof body.active === "boolean" ? body.active : undefined
      }
    });
    await audit({
      actorId: staffActorId(user),
      actorName: user.discordName,
      action: "SHOP_PRODUCT_UPDATE",
      target: product.id,
      source: auditSource(user)
    });
    return { product };
  });

  app.delete("/shop/products/:id", { preHandler: requirePermission("shop.manage") }, async (req) => {
    const user = req.authUser!;
    const id = (req.params as { id: string }).id;
    const existing = await prisma.product.findUnique({ where: { id } });
    if (!existing) fail(404, "Produkt nie istnieje");
    await prisma.product.update({ where: { id }, data: { active: false } });
    await audit({
      actorId: staffActorId(user),
      actorName: user.discordName,
      action: "SHOP_PRODUCT_DELETE",
      target: id,
      source: auditSource(user)
    });
    return { ok: true };
  });

  app.get("/shop/orders", async (req) => {
    const user = requireAuth(req);
    const manage = hasPermission(user.role as Role, user.extraPerms, "shop.manage");
    const take = parseTake((req.query as { take?: string }).take, 50, 200);
    const skip = parseSkip((req.query as { skip?: string }).skip);
    const orders = await prisma.order.findMany({
      where: manage ? undefined : { userId: user.id },
      orderBy: { createdAt: "desc" },
      take,
      skip,
      include: { product: true, user: { select: { id: true, discordName: true } } }
    });
    return { orders };
  });

  app.post("/shop/orders", async (req) => {
    const user = requireAuth(req);
    if (user.service) fail(400, "Konto systemowe nie może składać zamówień");
    const productId = asString(asRecord(req.body).productId).trim();
    if (!productId) fail(400, "Podaj produkt");
    const product = await prisma.product.findUnique({ where: { id: productId } });
    if (!product || !product.active) fail(404, "Produkt nie istnieje albo jest nieaktywny");
    const link = await prisma.accountLink.findUnique({ where: { userId: user.id } });
    const order = await prisma.order.create({
      data: {
        productId: product.id,
        userId: user.id,
        status: "PENDING",
        amount: product.price,
        currency: product.currency,
        minecraftNick: link?.minecraftNick
      },
      include: { product: true }
    });
    await audit({
      actorId: user.id,
      actorName: user.discordName,
      action: "SHOP_ORDER_CREATE",
      target: order.id,
      source: auditSource(user)
    });
    return { order };
  });

  app.post("/shop/orders/:id/complete", { preHandler: requirePermission("shop.manage") }, async (req) => {
    const user = req.authUser!;
    const existing = await prisma.order.findUnique({ where: { id: (req.params as { id: string }).id } });
    if (!existing) fail(404, "Zamówienie nie istnieje");
    if (existing.status !== "DELIVERED" && existing.status !== "PAID") {
      await prisma.order.update({ where: { id: existing.id }, data: { status: "PAID" } });
    }
    const delivered = await deliverOrder(existing.id, user.discordName, staffActorId(user));
    return { order: delivered };
  });

  app.post("/shop/webhook", async (req) => {
    const expected = config.paymentWebhookSecret;
    if (!expected) fail(503, "Webhook płatności nie jest skonfigurowany");
    const header = req.headers["x-webhook-secret"];
    const provided = typeof header === "string" ? header : Array.isArray(header) ? header[0] || "" : "";
    if (!provided || !safeEqual(provided, expected)) fail(401, "Nieprawidłowy sekret webhooka");
    const body = asRecord(req.body);
    const orderId = asString(body.orderId || body.id).trim();
    if (!orderId) fail(400, "Brak identyfikatora zamówienia");
    const existing = await prisma.order.findUnique({ where: { id: orderId } });
    if (!existing) fail(404, "Zamówienie nie istnieje");
    if (existing.status === "DELIVERED") return { ok: true, order: existing };
    await prisma.order.update({ where: { id: orderId }, data: { status: "PAID" } });
    const order = await deliverOrder(orderId, "PAYMENT_WEBHOOK");
    return { ok: true, order };
  });
}
