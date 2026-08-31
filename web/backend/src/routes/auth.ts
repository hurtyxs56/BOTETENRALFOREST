import type { FastifyInstance } from "fastify";
import { randomBytes } from "node:crypto";
import { WebRole } from "@prisma/client";
import { config } from "../config.js";
import { prisma } from "../lib/prisma.js";
import { createSession, destroySession, sessionCookieName, cookieOptions } from "../lib/session.js";
import { requireAuth } from "../middleware/auth.js";
import { audit } from "../lib/audit.js";

function mapDiscordRoles(roleIds: string[]): WebRole {
  const map = config.discord.roles;
  if (map.OWNER && roleIds.includes(map.OWNER)) return "OWNER";
  if (map.ADMIN && roleIds.includes(map.ADMIN)) return "ADMIN";
  if (map.MODERATOR && roleIds.includes(map.MODERATOR)) return "MODERATOR";
  if (map.HELPER && roleIds.includes(map.HELPER)) return "HELPER";
  if (map.SUPPORT && roleIds.includes(map.SUPPORT)) return "SUPPORT";
  return "USER";
}

export async function authRoutes(app: FastifyInstance) {
  app.get("/auth/csrf", async (req, reply) => {
    let token = req.cookies?.ef_csrf;
    if (!token) {
      token = randomBytes(24).toString("hex");
      reply.setCookie("ef_csrf", token, {
        path: "/",
        sameSite: "lax",
        httpOnly: false,
        secure: process.env.NODE_ENV === "production"
      });
    }
    return { csrfToken: token };
  });

  app.get("/auth/discord", async (req, reply) => {
    const state = randomBytes(16).toString("hex");
    reply.setCookie("ef_oauth_state", state, {
      path: "/",
      httpOnly: true,
      sameSite: "lax",
      maxAge: 600,
      secure: process.env.NODE_ENV === "production"
    });
    const params = new URLSearchParams({
      client_id: config.discord.clientId,
      redirect_uri: config.discord.redirectUri,
      response_type: "code",
      scope: "identify email guilds guilds.members.read",
      state,
      prompt: "consent"
    });
    return reply.redirect(`https://discord.com/api/oauth2/authorize?${params.toString()}`);
  });

  app.get("/auth/discord/callback", async (req, reply) => {
    const query = req.query as { code?: string; state?: string; error?: string };
    if (query.error) return reply.redirect(`${config.publicWebUrl}/login?error=denied`);
    if (!query.code || !query.state || query.state !== req.cookies?.ef_oauth_state) {
      return reply.redirect(`${config.publicWebUrl}/login?error=state`);
    }
    reply.clearCookie("ef_oauth_state", { path: "/" });

    const tokenRes = await fetch("https://discord.com/api/oauth2/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: config.discord.clientId,
        client_secret: config.discord.clientSecret,
        grant_type: "authorization_code",
        code: query.code,
        redirect_uri: config.discord.redirectUri
      })
    });
    const tokenJson = (await tokenRes.json()) as { access_token?: string };
    if (!tokenRes.ok || !tokenJson.access_token) {
      return reply.redirect(`${config.publicWebUrl}/login?error=token`);
    }

    const headers = { Authorization: `Bearer ${tokenJson.access_token}` };
    const userRes = await fetch("https://discord.com/api/users/@me", { headers });
    const discordUser = (await userRes.json()) as {
      id: string;
      username: string;
      global_name?: string;
      avatar?: string;
      email?: string;
    };
    if (!discordUser.id) return reply.redirect(`${config.publicWebUrl}/login?error=user`);

    let role: WebRole = "USER";
    if (config.discord.guildId) {
      const memberRes = await fetch(
        `https://discord.com/api/users/@me/guilds/${config.discord.guildId}/member`,
        { headers }
      );
      if (memberRes.ok) {
        const member = (await memberRes.json()) as { roles?: string[] };
        role = mapDiscordRoles(member.roles || []);
      }
    }

    const count = await prisma.user.count();
    if (count === 0) role = "OWNER";

    const user = await prisma.user.upsert({
      where: { discordId: discordUser.id },
      update: {
        discordName: discordUser.global_name || discordUser.username,
        discordAvatar: discordUser.avatar || null,
        email: discordUser.email,
        role
      },
      create: {
        discordId: discordUser.id,
        discordName: discordUser.global_name || discordUser.username,
        discordAvatar: discordUser.avatar || null,
        email: discordUser.email,
        role
      }
    });

    const session = await createSession(user.id);
    reply.setCookie(sessionCookieName(), session.id, cookieOptions(session.expiresAt));
    await audit({
      actorId: user.id,
      actorName: user.discordName,
      action: "LOGIN",
      source: "WEB"
    });
    const dest = role === "USER" ? "/panel" : "/admin";
    return reply.redirect(`${config.publicWebUrl}${dest}`);
  });

  app.get("/auth/me", async (req) => {
    if (!req.authUser || req.authUser.service) return { user: null };
    const user = await prisma.user.findUnique({
      where: { id: req.authUser.id },
      include: { link: true }
    });
    return { user };
  });

  app.post("/auth/logout", async (req, reply) => {
    const user = requireAuth(req);
    await destroySession(req.cookies?.[sessionCookieName()]);
    reply.clearCookie(sessionCookieName(), { path: "/" });
    await audit({ actorId: user.id, actorName: user.discordName, action: "LOGOUT", source: "WEB" });
    return { ok: true };
  });
}
