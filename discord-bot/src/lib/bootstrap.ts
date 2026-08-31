import {
  ChannelType,
  PermissionFlagsBits,
  PermissionsBitField,
  type CategoryChannel,
  type Guild,
  type GuildChannel,
  type OverwriteResolvable,
  type Role,
  type TextChannel,
  type VoiceChannel
} from "discord.js";
import { config } from "../config.js";
import { apiSafe } from "./api.js";
import { helpFaqEmbeds, serverInfoEmbeds, shopGuideEmbeds } from "./channel-guides.js";
import { regulaminEmbeds } from "./regulamin.js";
import { saveAutomodSettings, saveDiscordSettings, type DiscordSettings } from "./settings.js";
import { ticketPanelPayload } from "../modules/tickets.js";
import { recruitmentPanel } from "../modules/recruitment.js";
import { linkPanelPayload } from "../modules/link-panel.js";
import {
  readOnlyOverwrites,
  lookDontJoinVoiceOverwrites,
  staffVoiceOverwrites,
  statsVoiceOverwrites,
  verificationOverwrites,
  verifiedAccessOverwrites,
  verificationPanel,
  voiceAccessOverwrites
} from "../modules/verification.js";

export const STANDARD_ROLES = [
  { key: "player", name: "Gracz", mcRank: "DEFAULT", color: 0x7d9b84, hoist: false, priority: 10 },
  { key: "miniMedia", name: "Mini-Media", mcRank: "MINI-MEDIA", color: 0xffb3c1, hoist: true, priority: 22 },
  { key: "media", name: "Media", mcRank: "MEDIA", color: 0xff8fab, hoist: true, priority: 26 },
  { key: "creator", name: "Twórca", mcRank: "YOUTUBER", color: 0xff6b8a, hoist: true, priority: 30 },
  { key: "vip", name: "VIP", mcRank: "VIP", color: 0xc9a227, hoist: true, priority: 35 },
  { key: "svip", name: "SVIP", mcRank: "SVIP", color: 0x58b46f, hoist: true, priority: 40 },
  { key: "mvip", name: "MVIP", mcRank: "MVIP", color: 0x7ea8ff, hoist: true, priority: 45 },
  { key: "elita", name: "Elita", mcRank: "ELITA", color: 0xb388ff, hoist: true, priority: 50 },
  { key: "budowniczy", name: "Budowniczy", mcRank: "BUDOWNICZY", color: 0xc4a574, hoist: true, priority: 55 },
  { key: "helper", name: "Helper", mcRank: "HELPER", color: 0x8fd19f, hoist: true, priority: 60 },
  { key: "mod", name: "Moderator", mcRank: "MODERATOR", color: 0xe6d48a, hoist: true, priority: 70 },
  { key: "tech", name: "Technik", mcRank: "TECHNIK", color: 0x6ec6d9, hoist: true, priority: 78 },
  { key: "admin", name: "Admin", mcRank: "ADMIN", color: 0xe0a0a0, hoist: true, priority: 82 },
  { key: "headadmin", name: "Head Admin", mcRank: "HEADADMIN", color: 0xc45c5c, hoist: true, priority: 90 },
  { key: "coowner", name: "Współwłaściciel", mcRank: "WSWLASCICIEL", color: 0xe8b84a, hoist: true, priority: 95 },
  { key: "owner", name: "Właściciel", mcRank: "WŁAŚCICIEL", color: 0xffc14a, hoist: true, priority: 100 }
] as const;

const BOT_ROLE = {
  key: "bot",
  name: "Bot",
  color: 0x0a0a0a,
  hoist: true,
  priority: 18
} as const;

export type BootstrapResult = {
  roles: Record<string, Role>;
  channels: Record<string, string>;
  wiped: boolean;
};

export type BootstrapOptions = {
  wipe?: boolean;
};

export function deco(emoji: string, label: string) {
  return `「${emoji}」《${label}》`;
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function technikPermissions() {
  return new PermissionsBitField(PermissionsBitField.All).remove(
    PermissionFlagsBits.Administrator,
    PermissionFlagsBits.BanMembers,
    PermissionFlagsBits.KickMembers,
    PermissionFlagsBits.ModerateMembers
  );
}

function canManage(guild: Guild) {
  const me = guild.members.me;
  if (!me) return false;
  return me.permissions.has(PermissionFlagsBits.ManageChannels) && me.permissions.has(PermissionFlagsBits.ManageRoles);
}

function normalizeRoleName(name: string) {
  return name
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .trim();
}

function roleNameMatches(roleName: string, spec: (typeof STANDARD_ROLES)[number]) {
  const got = normalizeRoleName(roleName);
  const aliases: string[] = [spec.name, spec.mcRank, spec.key];
  if (spec.key === "owner") aliases.push("Wlasciciel", "Owner", "właściciel");
  if (spec.key === "coowner") aliases.push("wswlasciciel", "Wspolwlasciciel", "Współwłaściciel");
  if (spec.key === "headadmin") aliases.push("HeadAdmin", "Head-Admin");
  if (spec.key === "tech") aliases.push("Technician", "Tech");
  if (spec.key === "mod") aliases.push("Mod", "Moderator");
  if (spec.key === "creator") aliases.push("Youtuber", "YouTuber", "Twórca", "Tworca");
  if (spec.key === "miniMedia") aliases.push("Mini Media", "MiniMedia", "mini-media");
  if (spec.key === "player") aliases.push("Gracz", "default", "Default");
  if (spec.key === "mvip") aliases.push("MVP", "M-VIP");
  return aliases.some((alias) => normalizeRoleName(alias) === got);
}

function rolePermissions(key: string) {
  if (key === "owner" || key === "coowner" || key === "headadmin") {
    return [PermissionFlagsBits.Administrator];
  }
  if (key === "tech") return technikPermissions();
  if (key === "admin") {
    return new PermissionsBitField([
      PermissionFlagsBits.KickMembers,
      PermissionFlagsBits.BanMembers,
      PermissionFlagsBits.ModerateMembers,
      PermissionFlagsBits.ManageMessages,
      PermissionFlagsBits.ManageNicknames,
      PermissionFlagsBits.MuteMembers,
      PermissionFlagsBits.DeafenMembers,
      PermissionFlagsBits.MoveMembers,
      PermissionFlagsBits.ViewAuditLog,
      PermissionFlagsBits.ManageChannels
    ]);
  }
  if (key === "mod") {
    return new PermissionsBitField([
      PermissionFlagsBits.KickMembers,
      PermissionFlagsBits.ModerateMembers,
      PermissionFlagsBits.ManageMessages,
      PermissionFlagsBits.MuteMembers,
      PermissionFlagsBits.MoveMembers
    ]);
  }
  if (key === "helper") {
    return new PermissionsBitField([
      PermissionFlagsBits.ManageMessages,
      PermissionFlagsBits.ModerateMembers,
      PermissionFlagsBits.MuteMembers
    ]);
  }
  return undefined;
}

function channelKey(name: string) {
  const inner = name.match(/《([^》]+)》/)?.[1] || name;
  return inner
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9]+/g, "");
}

function matchesName(current: string, wanted: string, aliases: string[] = []) {
  if (current === wanted) return true;
  const key = channelKey(current);
  return [wanted, ...aliases].some((alias) => channelKey(alias) === key || current === alias);
}

async function wipeGuild(guild: Guild) {
  await guild.channels.fetch().catch(() => undefined);
  const channels = [...guild.channels.cache.values()].sort((a, b) => {
    const ac = a.type === ChannelType.GuildCategory ? 1 : 0;
    const bc = b.type === ChannelType.GuildCategory ? 1 : 0;
    return ac - bc;
  });
  for (const ch of channels) {
    const channel = ch as GuildChannel;
    if (!channel.deletable) continue;
    await channel.delete("Eternal Forest /setup — czyszczenie kanałów").catch((error: Error) => {
      console.warn(`[setup] nie usunięto kanału ${channel.name}: ${error.message}`);
    });
    await sleep(280);
  }

  await guild.roles.fetch().catch(() => undefined);
  const me = guild.members.me;
  const ceiling = me?.roles.highest.position ?? 0;
  const roles = [...guild.roles.cache.values()].sort((a, b) => a.position - b.position);
  for (const role of roles) {
    if (role.id === guild.id) continue;
    if (role.managed) continue;
    if (!role.editable) continue;
    if (role.position >= ceiling) continue;
    await role.delete("Eternal Forest /setup — czyszczenie rang").catch((error: Error) => {
      console.warn(`[setup] nie usunięto rangi ${role.name}: ${error.message}`);
    });
    await sleep(280);
  }
}

async function ensureRole(guild: Guild, spec: (typeof STANDARD_ROLES)[number]) {
  const existing = guild.roles.cache.find((r) => !r.managed && roleNameMatches(r.name, spec));
  const mentionable = spec.key === "admin" || spec.key === "mod" || spec.key === "helper" || spec.key === "headadmin";
  const permissions = rolePermissions(spec.key);
  if (existing) {
    await existing
      .edit({
        name: spec.name,
        color: spec.color,
        hoist: spec.hoist,
        mentionable,
        permissions,
        reason: "Eternal Forest — aktualizacja rangi"
      })
      .catch(() => existing);
    return existing;
  }
  try {
    return await guild.roles.create({
      name: spec.name,
      color: spec.color,
      hoist: spec.hoist,
      mentionable,
      permissions,
      reason: "Eternal Forest — ranga standardowa"
    });
  } catch {
    return guild.roles.create({
      name: spec.name,
      color: spec.color,
      hoist: spec.hoist,
      mentionable,
      reason: "Eternal Forest — ranga standardowa"
    });
  }
}

async function ensureBotRole(guild: Guild): Promise<Role> {
  const me = guild.members.me;
  let role = guild.roles.cache.find((r) => !r.managed && normalizeRoleName(r.name) === "bot");
  if (role) {
    await role
      .edit({
        name: BOT_ROLE.name,
        color: BOT_ROLE.color,
        hoist: true,
        mentionable: false,
        reason: "Eternal Forest — ranga bota"
      })
      .catch(() => role);
  } else {
    role = await guild.roles.create({
      name: BOT_ROLE.name,
      color: BOT_ROLE.color,
      hoist: true,
      mentionable: false,
      permissions: [],
      reason: "Eternal Forest — ranga bota"
    });
  }
  if (me && !me.roles.cache.has(role.id)) {
    await me.roles.add(role, "Eternal Forest — ranga bota").catch((error: Error) => {
      console.warn(`[setup] nie nadano rangi Bot: ${error.message}`);
    });
  }
  return role;
}

async function orderRoles(guild: Guild, roles: Record<string, Role>) {
  const me = guild.members.me;
  if (!me) return;
  const ceiling = me.roles.highest.position;
  const ranked = [
    ...STANDARD_ROLES.map((spec) => ({ role: roles[spec.key], priority: spec.priority as number })),
    { role: roles.bot, priority: BOT_ROLE.priority as number }
  ]
    .filter((row) => Boolean(row.role))
    .filter((row) => row.role.editable && row.role.position < ceiling)
    .sort((a, b) => a.priority - b.priority);

  if (!ranked.length) return;
  const start = Math.max(1, ceiling - ranked.length);
  const payload = ranked.map((row, index) => ({
    role: row.role,
    position: start + index
  }));
  await guild.roles.setPositions(payload).catch(async (error: Error) => {
    console.warn(`[setup] setPositions: ${error.message} — próbuję po kolei`);
    for (const item of payload) {
      await item.role.setPosition(item.position).catch(() => undefined);
      await sleep(200);
    }
  });
}

async function wipeBotMessages(channel: TextChannel, botId: string, limit = 20) {
  const recent = await channel.messages.fetch({ limit }).catch(() => null);
  if (!recent?.size) return;
  const mine = recent.filter((m) => m.author.id === botId);
  if (!mine.size) return;
  await channel.bulkDelete(mine).catch(async () => {
    for (const msg of mine.values()) {
      await msg.delete().catch(() => undefined);
    }
  });
}

async function applyOverwrites(
  channel: { name: string; permissionOverwrites: { set: (overwrites: OverwriteResolvable[], reason?: string) => Promise<unknown> } },
  overwrites?: OverwriteResolvable[]
) {
  if (!overwrites?.length) return;
  try {
    await channel.permissionOverwrites.set(overwrites, "Eternal Forest — uprawnienia kanału");
  } catch (error) {
    console.warn(`[setup] uprawnienia ${channel.name}: ${(error as Error).message}`);
  }
}

async function ensureCategory(
  guild: Guild,
  name: string,
  aliases: string[] = [],
  overwrites?: OverwriteResolvable[]
) {
  const existing = guild.channels.cache.find(
    (c) => c.type === ChannelType.GuildCategory && matchesName(c.name, name, aliases)
  );
  if (existing) {
    const cat = existing as CategoryChannel;
    if (cat.name !== name) await cat.setName(name).catch(() => undefined);
    await applyOverwrites(cat, overwrites);
    return cat;
  }
  const created = await guild.channels.create({
    name,
    type: ChannelType.GuildCategory,
    permissionOverwrites: overwrites
  });
  await sleep(250);
  return created;
}

async function ensureText(
  guild: Guild,
  name: string,
  parent: CategoryChannel,
  topic?: string,
  extra?: { overwrites?: OverwriteResolvable[]; aliases?: string[] }
) {
  const existing = guild.channels.cache.find(
    (c) =>
      c.type === ChannelType.GuildText &&
      matchesName(c.name, name, extra?.aliases || []) &&
      (c.parentId === parent.id || !c.parentId)
  );
  if (existing) {
    if (existing.name !== name) await existing.setName(name).catch(() => undefined);
    if ("setParent" in existing && existing.parentId !== parent.id) {
      await (existing as TextChannel).setParent(parent.id).catch(() => undefined);
    }
    if (extra?.overwrites && "permissionOverwrites" in existing) {
      await applyOverwrites(existing as TextChannel, extra.overwrites);
    }
    return existing as TextChannel;
  }
  const created = await guild.channels.create({
    name,
    type: ChannelType.GuildText,
    parent: parent.id,
    topic,
    permissionOverwrites: extra?.overwrites
  });
  await sleep(250);
  return created;
}

async function ensureVoice(
  guild: Guild,
  name: string,
  parent: CategoryChannel,
  extra?: {
    overwrites?: OverwriteResolvable[];
    aliases?: string[];
    prefixes?: string[];
    bitrate?: number;
    userLimit?: number;
  }
) {
  const existing = guild.channels.cache.find((c) => {
    if (c.type !== ChannelType.GuildVoice) return false;
    if (extra?.prefixes?.some((p) => c.name.startsWith(p))) {
      if (c.parentId && c.parentId !== parent.id) return false;
      return true;
    }
    return matchesName(c.name, name, extra?.aliases || []);
  });
  if (existing) {
    const voice = existing as VoiceChannel;
    if (voice.parentId !== parent.id) {
      await voice.setParent(parent.id, { lockPermissions: false }).catch(() => undefined);
    }
    if (voice.name !== name) await voice.setName(name).catch(() => undefined);
    await applyOverwrites(voice, extra?.overwrites);
    if (extra?.bitrate || extra?.userLimit != null) {
      await voice
        .edit({
          bitrate: extra.bitrate,
          userLimit: extra.userLimit
        })
        .catch(() => undefined);
    }
    return voice;
  }
  const created = await guild.channels.create({
    name,
    type: ChannelType.GuildVoice,
    parent: parent.id,
    permissionOverwrites: extra?.overwrites,
    bitrate: extra?.bitrate,
    userLimit: extra?.userLimit
  });
  await sleep(250);
  return created;
}

async function removeDeadVipVoice(guild: Guild) {
  const doomed = [...guild.channels.cache.values()].filter((c) => {
    if (c.type !== ChannelType.GuildVoice) return false;
    const key = channelKey(c.name);
    return key === "vip" || key === "vipvoice";
  });
  for (const ch of doomed) {
    await ch.delete("Eternal Forest — usunięcie VIP Voice").catch((error: Error) => {
      console.warn(`[setup] nie usunięto VIP Voice (${ch.name}): ${error.message}`);
    });
    await sleep(200);
  }
}

export async function bootstrapGuild(guild: Guild, options: BootstrapOptions = {}): Promise<BootstrapResult> {
  await guild.members.fetchMe().catch(() => undefined);
  if (!canManage(guild)) {
    throw new Error("Bot potrzebuje uprawnień: Zarządzanie kanałami i Zarządzanie rolami (albo Administrator).");
  }

  if (options.wipe) {
    console.log(`[setup] czyszczenie gildii ${guild.name} (${guild.id})`);
    await wipeGuild(guild);
  }

  await guild.roles.fetch();
  await guild.channels.fetch();
  await removeDeadVipVoice(guild);

  const roles: Record<string, Role> = {};
  roles.bot = await ensureBotRole(guild);
  await sleep(200);
  for (const spec of STANDARD_ROLES) {
    roles[spec.key] = await ensureRole(guild, spec);
    await sleep(200);
  }
  await orderRoles(guild, roles);

  const me = guild.members.me;
  if (me && roles.bot && !me.roles.cache.has(roles.bot.id)) {
    await me.roles.add(roles.bot).catch(() => undefined);
  }

  const ownerRole = roles.owner;
  if (ownerRole && guild.ownerId) {
    const ownerMember = await guild.members.fetch(guild.ownerId).catch(() => null);
    if (ownerMember && !ownerMember.roles.cache.has(ownerRole.id)) {
      await ownerMember.roles.add(ownerRole, "Eternal Forest — ranga właściciela serwera").catch(() => undefined);
    }
  }

  const staff = [
    roles.owner,
    roles.coowner,
    roles.headadmin,
    roles.admin,
    roles.tech,
    roles.mod,
    roles.helper
  ].filter(Boolean);
  const premium = [roles.elita, roles.mvip, roles.svip, roles.vip].filter(Boolean);
  const verified = roles.player;
  const botId = guild.client.user!.id;
  const locked = verifiedAccessOverwrites(guild.id, botId, verified, staff);
  const readOnly = readOnlyOverwrites(guild.id, botId, verified, staff);
  const voiceOw = voiceAccessOverwrites(guild.id, botId, verified, staff, premium);
  const staffVoiceOw = staffVoiceOverwrites(guild.id, botId, staff);
  const statsVoiceOw = statsVoiceOverwrites(guild.id, botId, verified, staff, premium);
  const helpBoothOw = lookDontJoinVoiceOverwrites(guild.id, botId, verified, staff);
  const verifyOw = verificationOverwrites(guild.id, botId);
  const staffLogs = [
    { id: guild.id, deny: [PermissionFlagsBits.ViewChannel] },
    ...staff.map((role) => ({
      id: role.id,
      allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory]
    })),
    {
      id: botId,
      allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ManageChannels]
    }
  ];

  const verifyCat = await ensureCategory(guild, deco("✅", "weryfikacja"), ["weryfikacja", "verify"]);
  const infoCat = await ensureCategory(
    guild,
    deco("📌", "informacje"),
    ["Informacje", "🌲 Informacje", "informacje"],
    readOnly
  );
  const chatCat = await ensureCategory(
    guild,
    deco("💬", "społeczność"),
    ["Społeczność", "💬 Społeczność", "chat", "spolecznosc"],
    locked
  );
  const mcCat = await ensureCategory(guild, deco("⛏️", "minecraft"), ["Minecraft", "🎮 Minecraft"], locked);
  const helpCat = await ensureCategory(guild, deco("🆘", "pomoc"), ["pomoc", "support", "help"], locked);
  const shopCat = await ensureCategory(guild, deco("🛒", "sklep"), ["sklep", "rangi", "Giveaway", "🎁 Giveaway"], locked);
  const recruitCat = await ensureCategory(guild, deco("📝", "rekrutacja"), ["rekrutacja", "rekrutacje"]);
  const voiceCat = await ensureCategory(guild, deco("🔊", "głosowe"), ["glosowe", "voice", "głosowe"], voiceOw);
  const musicCat = await ensureCategory(guild, deco("🎵", "muzyka"), ["muzyka", "music-only", "only-muzyka"], voiceOw);
  const maxyCat = await ensureCategory(guild, "🔊 MAXY", ["MAXY", "maxy", deco("🔊", "maxy"), deco("🔊", "MAXY")], voiceOw);
  const helpVoiceCat = await ensureCategory(
    guild,
    deco("🎧", "pomoc głosowa"),
    ["pomoc-glosowa", "pomoc głosowa", "support-voice"],
    voiceOw
  );
  const stCat = await ensureCategory(
    guild,
    deco("📊", "statystyki"),
    ["Status", "📊 Status", "status", "statystyki"],
    locked
  );
  const ticketsCat = await ensureCategory(guild, deco("🎫", "tickety"), ["Tickety", "📩 Tickety", "tickety"], staffLogs);
  const staffCat = await ensureCategory(
    guild,
    deco("🛡️", "administracja"),
    ["Logi", "📋 Logi", "logi", "administracja"],
    staffLogs
  );

  const discordEarly: DiscordSettings = { ticketsCategoryId: ticketsCat.id, recruitmentCategoryId: recruitCat.id };
  await saveDiscordSettings(discordEarly, guild.id).catch(() => undefined);

  const verify = await ensureText(guild, deco("✅", "weryfikacja"), verifyCat, "Cyfra + cyfra = ranga Gracz", {
    overwrites: verifyOw,
    aliases: ["weryfikacja", "verify"]
  });
  const linkCh = await ensureText(guild, deco("🔑", "klucz"), verifyCat, "Powiąż Discord ↔ Minecraft: kod z DC albo z gry", {
    overwrites: locked,
    aliases: ["klucz", "link", "powiaz", "powiąż"]
  });
  const regulamin = await ensureText(guild, deco("📜", "regulamin"), infoCat, "Zasady Discorda i Minecrafta", {
    overwrites: readOnly,
    aliases: ["regulamin"]
  });
  const ogloszenia = await ensureText(guild, deco("📣", "ogłoszenia"), infoCat, "Komunikaty ekipy — tylko odczyt", {
    overwrites: readOnly,
    aliases: ["ogloszenia", "ogłoszenia"]
  });
  const oSerwerze = await ensureText(guild, deco("🌲", "o-serwerze"), infoCat, "Easy HC — jedno życie, trudność Easy. Bez publicznego IP", {
    overwrites: readOnly,
    aliases: ["o-serwerze", "info", "informacje-serwera"]
  });
  await ensureText(guild, deco("📰", "nowości"), infoCat, "Changelog, patche, reset mapy", {
    overwrites: readOnly,
    aliases: ["nowosci", "nowości", "changelog"]
  });
  const events = await ensureText(guild, deco("📅", "wydarzenia"), infoCat, "Eventy, dropy, starty edycji", {
    overwrites: readOnly,
    aliases: ["wydarzenia"]
  });
  const welcome = await ensureText(guild, deco("👋", "powitania"), infoCat, "Nowi gracze na serwerze", {
    overwrites: readOnly,
    aliases: ["powitania"]
  });
  const goodbye = await ensureText(guild, deco("🚪", "pożegnania"), infoCat, "Osoby, które wyszły", {
    overwrites: readOnly,
    aliases: ["pozegnania", "pożegnania"]
  });
  const czat = await ensureText(guild, deco("💬", "ogólny"), chatCat, "Główny czat społeczności", {
    overwrites: locked,
    aliases: ["czat", "ogolny", "ogólny", "general"]
  });
  await ensureText(guild, deco("🌙", "offtop"), chatCat, "Luźne rozmowy nie o serwerze", {
    overwrites: locked,
    aliases: ["offtop"]
  });
  await ensureText(guild, deco("😂", "memy"), chatCat, "Memy — bez NSFW i raidów", {
    overwrites: locked,
    aliases: ["memy"]
  });
  await ensureText(guild, deco("📷", "screenshoty"), chatCat, "Screeny z gry, budowle, klipy", {
    overwrites: locked,
    aliases: ["media", "zdjecia", "screenshoty", "klipy"]
  });
  const komendy = await ensureText(guild, deco("🤖", "komendy"), chatCat, "Tu leć slash commands bota", {
    overwrites: locked,
    aliases: ["komendy"]
  });

  const chatMc = await ensureText(guild, deco("🎮", "czat-gry"), mcCat, "Most Discord ↔ Minecraft na żywo", {
    overwrites: locked,
    aliases: ["chat-mc", "czat-gry", "czat-mc"]
  });
  await ensureText(guild, deco("🏰", "budowle"), mcCat, "Pochwal się bazą, farmą, miastem", {
    overwrites: locked,
    aliases: ["budowle", "builds"]
  });
  await ensureText(guild, deco("🧭", "szukam-ekipy"), mcCat, "LFG — kopanie, event, boss", {
    overwrites: locked,
    aliases: ["gry", "lfg", "szukam-ekipy"]
  });
  const status = await ensureText(guild, deco("📡", "status-mc"), mcCat, "Czy świat żyje, ile osób w grze", {
    overwrites: locked,
    aliases: ["status", "status-mc"]
  });

  const pomoc = await ensureText(guild, deco("❓", "pomoc"), helpCat, "FAQ: wejście, bany, itemy, płatności", {
    overwrites: locked,
    aliases: ["pomoc", "faq", "help"]
  });
  await ensureText(guild, deco("💡", "sugestie"), helpCat, "Pomysły na serwer — jeden pomysł = jedna wiadomość", {
    overwrites: locked,
    aliases: ["pomysly", "sugestie"]
  });
  const ticketPanel = await ensureText(
    guild,
    deco("🎫", "otwórz-ticket"),
    helpCat,
    "Zgłoszenie, odwołanie, skarga, sklep — prywatny kanał z ekipą",
    { overwrites: locked, aliases: ["ticket-panel", "otworz-ticket", "otwórz-ticket", "zgloszenia"] }
  );

  const shop = await ensureText(guild, deco("🛒", "sklep"), shopCat, "Easy HC — rangi nie dają extra życia", {
    overwrites: locked,
    aliases: ["sklep"]
  });
  await ensureText(guild, deco("⭐", "rangi"), shopCat, "Co dają rangi gracza i ekipy", {
    overwrites: locked,
    aliases: ["rangi"]
  });
  const giveaways = await ensureText(guild, deco("🎁", "giveaway"), shopCat, "Konkursy i dropy od ekipy", {
    overwrites: locked,
    aliases: ["giveaway"]
  });
  const recruitPanel = await ensureText(
    guild,
    deco("📋", "rekrutacja"),
    recruitCat,
    "Wymagania i przycisk rekrutacji do ekipy",
    { overwrites: locked, aliases: ["rekrutacja", "rekrutacje"] }
  );
  const recruitStaff = await ensureText(
    guild,
    deco("✅", "rekrutacja-decyzje"),
    recruitCat,
    "Potwierdzenia podań — tylko administracja",
    { overwrites: staffLogs, aliases: ["rekrutacja-decyzje", "rekrutacja-staff"] }
  );
  const logs = await ensureText(guild, deco("📋", "logi"), staffCat, "Logi bota i moderacji", {
    overwrites: staffLogs,
    aliases: ["logi"]
  });
  await ensureText(guild, deco("💬", "ekipa"), staffCat, "Czat administracji", {
    overwrites: staffLogs,
    aliases: ["ekipa", "staff-chat", "admin"]
  });

  const voiceGeneral = await ensureVoice(guild, deco("🔊", "ogólny"), voiceCat, {
    overwrites: voiceOw,
    aliases: ["ogolny", "ogólny", "general"]
  });
  const voiceMc = await ensureVoice(guild, deco("⛏️", "minecraft"), voiceCat, {
    overwrites: voiceOw,
    aliases: ["minecraft", "gra", "survival"]
  });
  const voiceAfk = await ensureVoice(guild, deco("💤", "afk"), voiceCat, {
    overwrites: voiceOw,
    aliases: ["afk"],
    userLimit: 0
  });
  const voiceStaff = await ensureVoice(guild, deco("🛡️", "staff"), voiceCat, {
    overwrites: staffVoiceOw,
    aliases: ["staff", "admin", "ekipa"]
  });
  const voiceMusic = await ensureVoice(guild, deco("🎵", "only-muzyka"), musicCat, {
    overwrites: voiceOw,
    aliases: ["muzyka-vc", "music", "muzyka", "only-muzyka"],
    bitrate: 96000
  });
  const voiceMax: Record<number, VoiceChannel> = {};
  for (let n = 2; n <= 7; n += 1) {
    voiceMax[n] = await ensureVoice(guild, `🔊 MAX ${n}`, maxyCat, {
      overwrites: voiceOw,
      aliases: [
        deco("🔊", `max ${n}`),
        deco("🔊", `MAX ${n}`),
        `MAX ${n}`,
        `max ${n}`,
        `max-${n}`,
        `max${n}`
      ],
      userLimit: n
    });
    await sleep(150);
  }
  const voiceWaiting = await ensureVoice(guild, deco("⏳", "oczekiwalnia"), helpVoiceCat, {
    overwrites: voiceOw,
    aliases: ["oczekiwalnia", "waiting", "poczekalnia"]
  });
  for (let n = 1; n <= 10; n += 1) {
    await ensureVoice(guild, deco("🆘", `pomoc #${n}`), helpVoiceCat, {
      overwrites: helpBoothOw,
      aliases: [`pomoc-${n}`, `pomoc #${n}`, `help-${n}`],
      userLimit: 2
    });
    await sleep(150);
  }
  const membersVoice = await ensureVoice(guild, deco("👥", "członkowie: 0"), stCat, {
    overwrites: statsVoiceOw,
    aliases: ["Członkowie", "czlonkowie"],
    prefixes: ["「👥」"],
    userLimit: 0
  });
  const onlineVoice = await ensureVoice(guild, deco("🟢", "online: 0"), stCat, {
    overwrites: statsVoiceOw,
    aliases: ["Online", "MC:"],
    prefixes: ["「🟢」", "「🎮」"],
    userLimit: 0
  });

  await guild.setAFKChannel(voiceAfk).catch((error: Error) => {
    console.warn(`[setup] AFK channel: ${error.message}`);
  });
  await guild.setAFKTimeout(300).catch(() => undefined);

  await wipeBotMessages(verify, botId);
  await verify.send(verificationPanel());
  await wipeBotMessages(linkCh, botId);
  await linkCh.send(linkPanelPayload());

  await wipeBotMessages(ticketPanel, botId);
  await ticketPanel.send(ticketPanelPayload(guild.id));

  const recruitRecent = await recruitPanel.messages.fetch({ limit: 10 }).catch(() => null);
  const hasRecruit = recruitRecent?.some((m) => m.author.id === botId && m.components.length > 0);
  if (!hasRecruit) {
    await recruitPanel.send(recruitmentPanel());
  }

  await wipeBotMessages(regulamin, botId);
  const rulesMsg = await regulamin.send({ embeds: regulaminEmbeds(guild.name || config.serverName) });
  await rulesMsg.pin("Easy HC — regulamin").catch(() => undefined);

  await wipeBotMessages(oSerwerze, botId);
  const infoMsg = await oSerwerze.send({ embeds: serverInfoEmbeds() });
  await infoMsg.pin("Easy HC — o serwerze").catch(() => undefined);
  await wipeBotMessages(pomoc, botId);
  const helpMsg = await pomoc.send({ embeds: helpFaqEmbeds() });
  await helpMsg.pin("Easy HC — pomoc").catch(() => undefined);
  await wipeBotMessages(shop, botId);
  const shopMsg = await shop.send({ embeds: shopGuideEmbeds() });
  await shopMsg.pin("Easy HC — sklep").catch(() => undefined);

  const roleCatalog = [
    { key: BOT_ROLE.key, name: BOT_ROLE.name, id: roles.bot?.id || "" },
    ...STANDARD_ROLES.map((spec) => ({ key: spec.key, name: spec.name, id: roles[spec.key]?.id || "" }))
  ].filter((row) => row.id);

  const staffRoleIds = [...new Set([...staff.map((r) => r.id), ...config.staffRoleIds])];
  const discord: DiscordSettings = {
    ticketsCategoryId: ticketsCat.id,
    ticketPanelChannelId: ticketPanel.id,
    logsChannelId: logs.id,
    giveawaysChannelId: giveaways.id,
    eventsChannelId: events.id,
    statusChannelId: status.id,
    chatMcChannelId: chatMc.id,
    welcomeChannelId: welcome.id,
    goodbyeChannelId: goodbye.id,
    memberCountChannelId: membersVoice.id,
    onlineCountChannelId: onlineVoice.id,
    verificationChannelId: verify.id,
    linkChannelId: linkCh.id,
    regulaminChannelId: regulamin.id,
    recruitmentCategoryId: recruitCat.id,
    recruitmentPanelChannelId: recruitPanel.id,
    recruitmentStaffChannelId: recruitStaff.id,
    verifiedRoleId: verified.id,
    playerRoleId: verified.id,
    botRoleId: roles.bot?.id,
    musicVoiceChannelId: voiceMusic.id,
    helpWaitingChannelId: voiceWaiting.id,
    welcomeEnabled: true,
    welcomeMessage: "Witaj {user} — Easy HC. Jesteś **{count}.** osobą w **{server}**. Jedno życie.",
    goodbyeEnabled: true,
    goodbyeMessage: "**{name}** wyszedł z serwera. Zostało nas **{count}**.",
    staffRoleIds,
    roleCatalog
  };
  await saveDiscordSettings(discord, guild.id).catch((error: Error) => {
    console.warn(`[setup] zapis ustawień Discord: ${error.message}`);
  });
  await saveAutomodSettings(
    {
      exemptRoleIds: staffRoleIds,
      roleCatalog
    },
    guild.id
  ).catch(() => undefined);

  await apiSafe("/ranks/mappings", {
    method: "PUT",
    body: {
      mappings: STANDARD_ROLES.map((spec) => ({
        mcRank: spec.mcRank,
        discordRole: roles[spec.key]?.id || spec.name,
        color: `#${spec.color.toString(16).padStart(6, "0")}`,
        priority: spec.priority
      }))
    }
  });

  return {
    roles,
    wiped: Boolean(options.wipe),
    channels: {
      verify: verify.id,
      klucz: linkCh.id,
      regulamin: regulamin.id,
      ogloszenia: ogloszenia.id,
      oSerwerze: oSerwerze.id,
      czat: czat.id,
      komendy: komendy.id,
      pomoc: pomoc.id,
      ticketPanel: ticketPanel.id,
      ticketsCategory: ticketsCat.id,
      shop: shop.id,
      recruitPanel: recruitPanel.id,
      recruitStaff: recruitStaff.id,
      recruitCategory: recruitCat.id,
      logs: logs.id,
      giveaways: giveaways.id,
      events: events.id,
      status: status.id,
      chatMc: chatMc.id,
      welcome: welcome.id,
      goodbye: goodbye.id,
      voiceGeneral: voiceGeneral.id,
      voiceMc: voiceMc.id,
      voiceAfk: voiceAfk.id,
      voiceStaff: voiceStaff.id,
      voiceMusic: voiceMusic.id,
      voiceMax2: voiceMax[2]!.id,
      voiceMax3: voiceMax[3]!.id,
      voiceMax4: voiceMax[4]!.id,
      voiceMax5: voiceMax[5]!.id,
      voiceMax6: voiceMax[6]!.id,
      voiceMax7: voiceMax[7]!.id,
      voiceWaiting: voiceWaiting.id,
      membersVoice: membersVoice.id,
      onlineVoice: onlineVoice.id
    }
  };
}

export function formatBootstrapSummary(guild: Guild, result: BootstrapResult) {
  const ranked = [...STANDARD_ROLES].sort((a, b) => b.priority - a.priority);
  const roleOrder = [
    ...ranked.map((spec) => result.roles[spec.key]),
    result.roles.bot
  ].filter(Boolean);
  return [
    `Serwer: **${guild.name}**`,
    result.wiped ? "Stare kanały i rangi zostały **usunięte** i utworzone od nowa." : "",
    "",
    "**Rangi** (od góry)",
    roleOrder.map((r) => `• ${r}`).join("\n"),
    "",
    "**Kanały**",
    `• <#${result.channels.verify}> — weryfikacja (matma = Gracz)`,
    `• <#${result.channels.klucz}> — klucz Discord ↔ Minecraft`,
    `• <#${result.channels.regulamin}> · <#${result.channels.oSerwerze}> · <#${result.channels.ogloszenia}>`,
    `• <#${result.channels.czat}> · <#${result.channels.chatMc}> — społeczność / czat z gry`,
    `• <#${result.channels.pomoc}> · <#${result.channels.ticketPanel}> — pomoc i tickety`,
    `• <#${result.channels.shop}> — sklep i rangi`,
    `• <#${result.channels.welcome}> · <#${result.channels.goodbye}> — powitania / pożegnania`,
    `• <#${result.channels.recruitPanel}> · <#${result.channels.recruitStaff}> — rekrutacja`,
    `• <#${result.channels.voiceGeneral}> · <#${result.channels.voiceMc}> · <#${result.channels.voiceAfk}> — głosowe`,
    `• <#${result.channels.voiceMax2}>–<#${result.channels.voiceMax7}> — MAXY (limit 2–7 osób)`,
    `• <#${result.channels.voiceStaff}> — tylko Helper+`,
    `• <#${result.channels.voiceMusic}> — only muzyka (Gracz+)`,
    `• <#${result.channels.voiceWaiting}> — poczekalnia; pomoc #1–#10 widać, bez wejścia`,
    `• <#${result.channels.logs}> · <#${result.channels.giveaways}> · <#${result.channels.status}>`
  ]
    .filter((line) => line !== undefined)
    .join("\n");
}
