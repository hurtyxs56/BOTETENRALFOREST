export type McStatus = {
  name?: string;
  ip?: string;
  version?: string;
  online?: boolean;
  playerCount?: number;
  maxPlayers?: number;
  tps?: number;
  mspt?: number;
  ramUsedMb?: number;
  ramMaxMb?: number;
  discordInvite?: string;
  players?: Array<{ uuid?: string; nick: string; rank?: string }>;
  totals?: { players?: number; playtimeMs?: string; kills?: number };
};

export type McPlayer = {
  nick: string;
  uuid?: string;
  rank?: string;
  playtimeMs?: string | number;
  kills?: number;
  deaths?: number;
  balance?: string | number;
  achievements?: number;
  online?: boolean;
  banned?: boolean;
  lastJoin?: string;
  link?: { discordId?: string; minecraftNick?: string } | null;
};

export type ChatRow = {
  id: string;
  nick: string;
  rank?: string;
  content: string;
  source?: string;
  createdAt?: string;
};

export type GiveawayRow = {
  id: string;
  prize: string;
  winnersCount?: number;
  endsAt: string;
  status: "SCHEDULED" | "ACTIVE" | "ENDED" | "CANCELLED" | string;
  channelId?: string | null;
  messageId?: string | null;
  winners?: string[];
};

export type TicketRow = {
  id: string;
  number?: number;
  title?: string;
  status?: string;
  discordChannelId?: string | null;
};
