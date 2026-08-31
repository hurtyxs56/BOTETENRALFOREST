export type WebRole = "OWNER" | "ADMIN" | "MODERATOR" | "HELPER" | "SUPPORT" | "USER";

export type TicketStatus = "OPEN" | "PENDING" | "CLOSED";
export type OrderStatus = "PENDING" | "PAID" | "DELIVERED" | "FAILED" | "REFUNDED";
export type GiveawayStatus = "SCHEDULED" | "ACTIVE" | "ENDED" | "CANCELLED";
export type AuditSource = "WEB" | "DISCORD" | "MINECRAFT" | "API" | "SYSTEM";
export type PunishmentType = "BAN" | "TEMPBAN" | "KICK" | "MUTE" | "UNMUTE" | "UNBAN" | "WARN" | "TIMEOUT";

export type AuthUser = {
  id: string;
  discordId: string;
  discordName: string;
  discordAvatar: string | null;
  email?: string | null;
  role: WebRole;
  extraPerms: string[];
  createdAt?: string;
  link?: AccountLink | null;
};

export type AccountLink = {
  id?: string;
  userId?: string;
  playerId?: string;
  discordId: string;
  minecraftUuid: string;
  minecraftNick: string;
  linkedAt?: string;
  player?: MinecraftPlayer | null;
};

export type MinecraftPlayer = {
  id: string;
  uuid: string;
  nick: string;
  rank: string;
  firstJoin?: string | null;
  lastJoin?: string | null;
  lastQuit?: string | null;
  playtimeMs: string | number;
  kills: number;
  deaths: number;
  balance: string | number;
  achievements: number;
  online: boolean;
  whitelisted?: boolean;
  mutedUntil?: string | null;
  banned?: boolean;
  createdAt?: string;
  link?: AccountLink | null;
  warnings?: Warning[];
  punishments?: Punishment[];
};

export type ServerStatus = {
  name?: string;
  ip?: string;
  version?: string;
  online: boolean;
  playerCount: number;
  maxPlayers: number;
  tps?: number;
  mspt?: number;
  ramUsedMb?: number;
  ramMaxMb?: number;
  cpu?: number;
  pingMs?: number;
  players?: Array<{ uuid?: string; nick: string; rank?: string }>;
  discordInvite?: string;
  totals?: {
    players?: number;
    playtimeMs?: string | number;
    kills?: number;
  };
};

export type NewsItem = {
  id: string;
  title: string;
  content: string;
  imageUrl?: string | null;
  published?: boolean;
  createdAt: string;
  updatedAt?: string;
  author?: { discordName?: string | null } | null;
};

export type EventItem = {
  id: string;
  title: string;
  description: string;
  startsAt: string;
  reward: string;
  location?: string | null;
  published?: boolean;
  createdBy?: string;
  createdAt?: string;
};

export type Product = {
  id: string;
  name: string;
  slug: string;
  description: string;
  price: string | number;
  currency: string;
  imageUrl?: string | null;
  category: string;
  mcCommand?: string;
  active?: boolean;
};

export type Order = {
  id: string;
  productId: string;
  product?: Product;
  userId?: string;
  status: OrderStatus;
  amount: string | number;
  currency: string;
  minecraftNick?: string | null;
  deliveredAt?: string | null;
  createdAt: string;
};

export type RankMapping = {
  id: string;
  mcRank: string;
  discordRole: string;
  color: string;
  priority: number;
};

export type Announcement = {
  id: string;
  title: string;
  content: string;
  ctaLabel?: string | null;
  ctaUrl?: string | null;
  publishWeb?: boolean;
  publishDiscord?: boolean;
  publishMinecraft?: boolean;
  createdBy?: string;
  createdAt: string;
};

export type Ticket = {
  id: string;
  number: number;
  title: string;
  category: string;
  status: TicketStatus;
  authorId?: string;
  author?: { discordName?: string | null } | null;
  assignee?: { discordName?: string | null } | null;
  createdAt: string;
  updatedAt?: string;
  closedAt?: string | null;
  messages?: TicketMessage[];
};

export type TicketMessage = {
  id: string;
  ticketId?: string;
  authorId?: string;
  author?: { discordName?: string | null } | null;
  content: string;
  fromStaff: boolean;
  createdAt: string;
};

export type NotificationItem = {
  id: string;
  type: string;
  title: string;
  body: string;
  read: boolean;
  createdAt: string;
};

export type Reward = {
  id: string;
  name: string;
  description: string;
  mcCommand?: string;
  requirement: string;
  active?: boolean;
  claimed?: boolean;
};

export type Punishment = {
  id: string;
  playerId?: string | null;
  targetNick: string;
  targetUuid?: string | null;
  type: PunishmentType;
  reason: string;
  durationMs?: string | number | null;
  active: boolean;
  staffName: string;
  source: AuditSource;
  createdAt: string;
  expiresAt?: string | null;
};

export type Warning = {
  id: string;
  reason: string;
  staffName: string;
  source?: AuditSource;
  createdAt: string;
};

export type Giveaway = {
  id: string;
  prize: string;
  winnersCount: number;
  endsAt: string;
  status: GiveawayStatus;
  winners?: string[];
  createdBy?: string;
  createdAt?: string;
  entries?: Array<{ userId: string; user?: { discordName?: string } }>;
};

export type AuditLog = {
  id: string;
  actorId?: string | null;
  actorName: string;
  action: string;
  target?: string | null;
  reason?: string | null;
  source: AuditSource;
  metadata?: unknown;
  createdAt: string;
};

export type ChatLine = {
  id?: string;
  nick: string;
  rank?: string;
  content: string;
  source?: AuditSource;
  createdAt?: string;
};

export type ChartPoint = {
  t?: string;
  label?: string;
  v?: number;
  value?: number;
  name?: string;
};

export type AnalyticsPayload = {
  totals?: Record<string, number | string>;
  series?: Record<string, ChartPoint[]>;
  range?: string;
};

export type MusicState = {
  playing?: boolean;
  paused?: boolean;
  volume?: number;
  current?: { title?: string; author?: string; uri?: string } | null;
  queue?: Array<{ title?: string; author?: string; uri?: string }>;
};

export const ALL_PERMISSIONS = [
  "minecraft.console",
  "minecraft.ban",
  "minecraft.kick",
  "minecraft.mute",
  "minecraft.whitelist",
  "minecraft.command",
  "minecraft.teleport",
  "discord.moderation",
  "tickets.manage",
  "economy.manage",
  "settings.manage",
  "shop.manage",
  "logs.view",
  "giveaways.manage",
  "events.manage",
  "roles.manage",
  "announcements.publish",
  "news.manage",
  "music.control",
  "analytics.view",
  "users.manage",
  "automod.manage",
  "integrations.manage"
] as const;

export const AUTOMOD_DEFAULTS = {
  spam: true,
  flood: true,
  ads: true,
  discordInvites: true,
  links: true,
  caps: true,
  badWords: true,
  mentionSpam: true,
  badWordsList: [] as string[],
  maxMentions: 5,
  floodMax: 5,
  floodWindowMs: 5000,
  capsRatio: 0.75,
  timeoutSeconds: 60,
  exemptRoleIds: [] as string[],
  roleCatalog: [] as Array<{ id: string; name: string; key: string }>
};

export type AutomodSettings = typeof AUTOMOD_DEFAULTS;
