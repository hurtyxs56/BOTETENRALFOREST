import {
  AudioPlayer,
  AudioPlayerStatus,
  NoSubscriberBehavior,
  StreamType,
  VoiceConnectionStatus,
  createAudioPlayer,
  createAudioResource,
  entersState,
  getVoiceConnection,
  getVoiceConnections,
  joinVoiceChannel,
  type AudioResource,
  type DiscordGatewayAdapterCreator,
  type VoiceConnection
} from "@discordjs/voice";
import {
  ActivityType,
  ChannelType,
  Events,
  type ChatInputCommandInteraction,
  type Client,
  type GuildMember,
  type VoiceBasedChannel
} from "discord.js";
import { apiSafe } from "../lib/api.js";
import { formatDuration } from "../lib/duration.js";
import { embed, okEmbed, respond } from "../lib/embeds.js";
import { resolveSpotify, isSpotifyInput, type SpotifyRef } from "../lib/spotify.js";
import { isSoundcloudInput } from "../lib/soundcloud.js";
import { resolveYtdlpBin, resolveYtdlpQuery, spawnYtdlpAudio, type YtdlpTrack } from "../lib/ytdlp.js";

type QueueTrack = {
  requestedBy: string;
  source: string;
  info: {
    title?: string;
    uri?: string | null;
    author?: string;
    length?: number;
  };
};

type GuildQueue = {
  tracks: QueueTrack[];
  current: QueueTrack | null;
  volume: number;
  paused: boolean;
};

type VoiceSession = {
  player: AudioPlayer;
  connection: VoiceConnection;
  resource: AudioResource | null;
  channelId: string;
  killStream: (() => void) | null;
};

const nowPlaying = new Map<string, string>();
const idleTimers = new Map<string, ReturnType<typeof setTimeout>>();

export function getNowPlayingLabel(): string | null {
  const first = nowPlaying.values().next().value as string | undefined;
  if (!first) return null;
  const extra = nowPlaying.size - 1;
  const label = extra > 0 ? `${first} (+${extra})` : first;
  return label.slice(0, 128);
}

/** @deprecated alias — panel i presence */
export function getJanuszNowPlayingLabel() {
  return getNowPlayingLabel();
}

function voiceStatusApi(channel: unknown): { setStatus: (status: string | null) => Promise<unknown> } | null {
  if (!channel || typeof channel !== "object") return null;
  const fn = (channel as { setStatus?: unknown }).setStatus;
  if (typeof fn !== "function") return null;
  return channel as { setStatus: (status: string | null) => Promise<unknown> };
}

function sourceOf(uri: string | null | undefined, extractor: string) {
  const u = String(uri || "");
  if (/spotify/i.test(extractor) || /spotify/i.test(u)) return "Spotify → YouTube";
  if (/soundcloud/i.test(extractor) || /soundcloud/i.test(u)) return "SoundCloud";
  if (/youtube/i.test(extractor) || /youtu/i.test(u)) return "YouTube";
  return extractor || "yt-dlp";
}

function fromYtdlp(row: YtdlpTrack, userId: string, sourceOverride?: string): QueueTrack {
  return {
    requestedBy: userId,
    source: sourceOverride || sourceOf(row.uri, row.extractor),
    info: {
      title: row.title,
      uri: row.uri,
      author: row.author,
      length: row.length
    }
  };
}

export class MusicManager {
  private client: Client;
  private queues = new Map<string, GuildQueue>();
  private sessions = new Map<string, VoiceSession>();

  constructor(client: Client) {
    this.client = client;
    void resolveYtdlpBin()
      .then((bin) => console.log(`[music] yt-dlp + ffmpeg · ${bin}`))
      .catch((error) => console.warn("[music] yt-dlp:", error instanceof Error ? error.message : error));
    this.client.on(Events.VoiceStateUpdate, (oldState, newState) => {
      const guildId = oldState.guild.id;
      const session = this.sessions.get(guildId);
      if (!session) return;
      const channelId = session.channelId;
      const left =
        oldState.channelId === channelId && newState.channelId !== channelId && !oldState.member?.user.bot;
      const joinedEmpty =
        newState.channelId === channelId && oldState.channelId !== channelId;
      if (!left && !joinedEmpty && newState.channelId !== channelId && oldState.channelId !== channelId) return;
      this.scheduleIdleLeave(guildId);
    });
  }

  private queue(guildId: string): GuildQueue {
    let q = this.queues.get(guildId);
    if (!q) {
      q = { tracks: [], current: null, volume: 80, paused: false };
      this.queues.set(guildId, q);
    }
    return q;
  }

  private async sync(path: string, guildId: string, discordId: string, body: Record<string, unknown> = {}) {
    await apiSafe(path, { method: "POST", discordId, body: { guildId, ...body } });
  }

  private scheduleIdleLeave(guildId: string) {
    const prev = idleTimers.get(guildId);
    if (prev) clearTimeout(prev);
    const session = this.sessions.get(guildId);
    if (!session) return;
    const ch = this.client.channels.cache.get(session.channelId);
    if (!ch || !("members" in ch)) return;
    const humans = [...(ch as VoiceBasedChannel).members.values()].filter((m) => !m.user.bot);
    if (humans.length) return;
    idleTimers.set(
      guildId,
      setTimeout(() => {
        idleTimers.delete(guildId);
        const still = this.sessions.get(guildId);
        if (!still) return;
        const channel = this.client.channels.cache.get(still.channelId);
        const left = channel && "members" in channel
          ? [...(channel as VoiceBasedChannel).members.values()].filter((m) => !m.user.bot)
          : [];
        if (left.length) return;
        this.queues.delete(guildId);
        this.drop(guildId);
      }, 45_000)
    );
  }

  private async playCurrent(guildId: string) {
    const q = this.queue(guildId);
    const session = this.sessions.get(guildId);
    const track = q.current;
    if (!session || !track?.info.uri) return;
    session.killStream?.();
    session.killStream = null;
    try {
      const audio = await spawnYtdlpAudio(track.info.uri);
      session.killStream = audio.kill;
      const resource = createAudioResource(audio.stream, {
        inputType: StreamType.Arbitrary,
        inlineVolume: true
      });
      resource.volume?.setVolume(Math.max(0, Math.min(1, q.volume / 100)));
      session.resource = resource;
      session.player.removeAllListeners("stateChange");
      session.player.on("stateChange", (oldState, newState) => {
        if (oldState.status === AudioPlayerStatus.Playing && newState.status === AudioPlayerStatus.Idle) {
          void this.next(guildId);
        }
      });
      session.player.play(resource);
      const title = track.info.title || "utwór";
      console.log(`[music] gra: ${title}`);
      void this.paintNowPlaying(guildId, title);
    } catch (error) {
      console.warn("[music] skip:", error instanceof Error ? error.message : error);
      void this.next(guildId);
    }
  }

  private async paintNowPlaying(guildId: string, title: string) {
    nowPlaying.set(guildId, title);
    const session = this.sessions.get(guildId);
    if (!session) return;
    const ch =
      this.client.channels.cache.get(session.channelId) ||
      (await this.client.channels.fetch(session.channelId).catch(() => null));
    const status = voiceStatusApi(ch);
    if (ch && "type" in ch && ch.type === ChannelType.GuildVoice && status) {
      await status.setStatus(title.slice(0, 496)).catch(() => undefined);
    }
    this.refreshActivity();
  }

  private clearNowPlaying(guildId: string) {
    nowPlaying.delete(guildId);
    const session = this.sessions.get(guildId);
    if (!session) return;
    const ch = this.client.channels.cache.get(session.channelId);
    const status = voiceStatusApi(ch);
    if (ch && "type" in ch && ch.type === ChannelType.GuildVoice && status) {
      void status.setStatus(null).catch(() => undefined);
    }
    this.refreshActivity();
  }

  private refreshActivity() {
    const label = getNowPlayingLabel();
    if (!this.client.user) return;
    if (label) {
      this.client.user.setPresence({
        status: "online",
        activities: [{ name: label, type: ActivityType.Listening }]
      });
    }
  }

  private guardVoice(guildId: string, connection: VoiceConnection) {
    connection.on(VoiceConnectionStatus.Disconnected, async () => {
      try {
        await Promise.race([
          entersState(connection, VoiceConnectionStatus.Signalling, 5_000),
          entersState(connection, VoiceConnectionStatus.Connecting, 5_000)
        ]);
      } catch {
        try {
          connection.rejoin();
          await entersState(connection, VoiceConnectionStatus.Ready, 15_000);
        } catch {
          const q = this.queues.get(guildId);
          if (!q?.current && !q?.tracks.length) this.drop(guildId);
        }
      }
    });
  }

  private async join(guildId: string, voice: VoiceBasedChannel, adapterCreator: DiscordGatewayAdapterCreator) {
    const existing = this.sessions.get(guildId);
    if (existing) {
      if (existing.channelId !== voice.id) {
        existing.connection.rejoin({ channelId: voice.id, selfDeaf: true, selfMute: false });
        existing.channelId = voice.id;
      }
      await entersState(existing.connection, VoiceConnectionStatus.Ready, 8_000).catch(() => undefined);
      return existing;
    }
    const connection = joinVoiceChannel({
      channelId: voice.id,
      guildId,
      adapterCreator,
      selfDeaf: true,
      selfMute: false
    });
    this.guardVoice(guildId, connection);
    const player = createAudioPlayer({
      behaviors: { noSubscriber: NoSubscriberBehavior.Play }
    });
    connection.subscribe(player);
    const session: VoiceSession = { player, connection, resource: null, channelId: voice.id, killStream: null };
    this.sessions.set(guildId, session);
    await entersState(connection, VoiceConnectionStatus.Ready, 8_000).catch(() => undefined);
    return session;
  }

  private drop(guildId: string) {
    const idle = idleTimers.get(guildId);
    if (idle) clearTimeout(idle);
    idleTimers.delete(guildId);
    this.clearNowPlaying(guildId);
    const session = this.sessions.get(guildId);
    if (!session) return;
    session.killStream?.();
    session.player.removeAllListeners();
    session.player.stop(true);
    session.connection.destroy();
    this.sessions.delete(guildId);
    getVoiceConnection(guildId)?.destroy();
  }

  private async next(guildId: string) {
    const q = this.queue(guildId);
    q.current = q.tracks.shift() || null;
    if (!q.current) {
      this.drop(guildId);
      return;
    }
    await this.playCurrent(guildId);
  }

  private musicVoice(member: GuildMember) {
    const voice = member.voice.channel;
    if (!voice) throw new Error("Wejdź na kanał głosowy.");
    return voice;
  }

  async play(interaction: ChatInputCommandInteraction, query: string) {
    if (!interaction.deferred && !interaction.replied) await interaction.deferReply();
    const member = interaction.member as GuildMember;
    const voice = this.musicVoice(member);
    if (!interaction.guild) throw new Error("Tylko na serwerze.");

    const guildId = interaction.guild.id;
    const userId = interaction.user.id;
    let items: QueueTrack[] = [];
    let source = "YouTube";
    let extra = "";

    if (isSoundcloudInput(query) || /^https?:\/\/.*soundcloud/i.test(query)) {
      const found = await resolveYtdlpQuery(query);
      items = found.map((row) => fromYtdlp(row, userId, "SoundCloud"));
      source = "SoundCloud";
      if (found.length > 1) extra = `\n+ **${found.length - 1}** ze SoundCloud do kolejki.`;
    } else {
      let spotify = null as Awaited<ReturnType<typeof resolveSpotify>>;
      try {
        spotify = await resolveSpotify(query);
      } catch (error) {
        if (isSpotifyInput(query)) throw error;
        console.warn("[music] spotify:", error instanceof Error ? error.message : error);
      }
      const firstSearch = spotify?.tracks[0]?.query || query;
      const found = await resolveYtdlpQuery(firstSearch);
      const item = fromYtdlp(found[0]!, userId, spotify ? "Spotify → YouTube" : undefined);
      if (spotify?.tracks[0]) this.applySpotifyMeta(item, spotify.tracks[0]);
      items = [item];
      source = spotify ? spotify.label : item.source;
      extra =
        spotify && spotify.tracks.length > 1
          ? `\n+ **${spotify.tracks.length - 1}** z ${spotify.label} do kolejki.`
          : found.length > 1
            ? `\n+ **${found.length - 1}** do kolejki.`
            : "";
      if (spotify && spotify.tracks.length > 1) {
        void this.enqueueSpotifyRest(guildId, spotify.tracks.slice(1), userId);
      } else if (!spotify && found.length > 1) {
        items.push(...found.slice(1).map((row) => fromYtdlp(row, userId)));
      }
    }

    const item = items[0];
    if (!item) throw new Error("Nie znaleziono utworu.");

    const q = this.queue(guildId);
    void this.sync("/music/play", guildId, interaction.user.id, {
      query,
      title: item.info.title,
      uri: item.info.uri,
      requestedBy: interaction.user.id
    });

    await this.join(guildId, voice, interaction.guild.voiceAdapterCreator as DiscordGatewayAdapterCreator);

    const title = item.info.title || query;
    const author = item.info.author || "";
    if (!q.current) {
      q.current = item;
      for (const row of items.slice(1)) q.tracks.push(row);
      await this.playCurrent(guildId);
      await respond(interaction, {
        embeds: [okEmbed("Odtwarzanie", `**${title}**\n${author}${extra}`).setFooter({ text: source })]
      });
    } else {
      q.tracks.push(item, ...items.slice(1));
      await respond(interaction, {
        embeds: [
          okEmbed("Dodano do kolejki", `**${title}**\npozycja ${q.tracks.length}${extra}`).setFooter({ text: source })
        ]
      });
    }
    this.scheduleIdleLeave(guildId);
  }

  private applySpotifyMeta(item: QueueTrack, ref: SpotifyRef) {
    item.info.title = ref.title;
    item.info.author = ref.author;
    item.source = "Spotify → YouTube";
  }

  private async enqueueSpotifyRest(guildId: string, rest: SpotifyRef[], userId: string) {
    const q = this.queue(guildId);
    for (const ref of rest) {
      try {
        const found = await resolveYtdlpQuery(ref.query);
        if (!found[0]) continue;
        const item = fromYtdlp(found[0], userId, "Spotify → YouTube");
        this.applySpotifyMeta(item, ref);
        q.tracks.push(item);
      } catch (error) {
        console.warn("[music] spotify skip:", ref.title, error instanceof Error ? error.message : error);
      }
    }
  }

  async pause(interaction: ChatInputCommandInteraction) {
    const guildId = interaction.guildId!;
    const q = this.queue(guildId);
    q.paused = !q.paused;
    const session = this.sessions.get(guildId);
    if (!session) throw new Error("Nic nie gra.");
    if (q.paused) session.player.pause();
    else session.player.unpause();
    await this.sync("/music/pause", guildId, interaction.user.id, { paused: q.paused });
    await respond(interaction, { embeds: [okEmbed(q.paused ? "Pauza" : "Wznowiono")] });
  }

  async skip(interaction: ChatInputCommandInteraction) {
    const guildId = interaction.guildId!;
    const session = this.sessions.get(guildId);
    if (!session) throw new Error("Nic nie gra.");
    await this.sync("/music/skip", guildId, interaction.user.id);
    session.killStream?.();
    session.player.stop(true);
    await respond(interaction, { embeds: [okEmbed("Pominięto")] });
  }

  async stop(interaction: ChatInputCommandInteraction) {
    const guildId = interaction.guildId!;
    this.queues.delete(guildId);
    await this.sync("/music/stop", guildId, interaction.user.id);
    this.drop(guildId);
    await respond(interaction, { embeds: [okEmbed("Zatrzymano", "Bot opuścił kanał głosowy.")] });
  }

  async volume(interaction: ChatInputCommandInteraction, level: number) {
    const guildId = interaction.guildId!;
    const q = this.queue(guildId);
    q.volume = level;
    const session = this.sessions.get(guildId);
    if (!session) throw new Error("Nic nie gra.");
    session.resource?.volume?.setVolume(Math.max(0, Math.min(1, level / 100)));
    await this.sync("/music/volume", guildId, interaction.user.id, { volume: level });
    await respond(interaction, { embeds: [okEmbed("Głośność", `${level}%`)] });
  }

  async showQueue(interaction: ChatInputCommandInteraction) {
    const guildId = interaction.guildId!;
    const remote = await apiSafe<{
      current?: { title?: string };
      tracks?: Array<{ title?: string }>;
      volume?: number;
    }>("/music/queue", { query: { guildId } });
    const q = this.queue(guildId);
    const currentTitle = remote?.current?.title || q.current?.info.title || "—";
    const tracks = remote?.tracks?.length
      ? remote.tracks.map((t, i) => `**${i + 1}.** ${t.title || "utwór"}`)
      : q.tracks.map((t, i) => `**${i + 1}.** ${t.info.title || "utwór"} (${formatDuration(t.info.length || 0)})`);
    await respond(interaction, {
      embeds: [
        embed("Kolejka", `**Teraz:** ${currentTitle}\n\n${tracks.slice(0, 15).join("\n") || "Pusto."}`).setFooter({
          text: `Głośność: ${remote?.volume ?? q.volume}% · yt-dlp + ffmpeg`
        })
      ]
    });
  }

  async destroy() {
    for (const guildId of [...this.sessions.keys()]) this.drop(guildId);
    for (const conn of getVoiceConnections().values()) conn.destroy();
  }
}

export async function cmdMusic(manager: MusicManager, interaction: ChatInputCommandInteraction) {
  const sub = interaction.options.getSubcommand();
  if (sub === "play") return manager.play(interaction, interaction.options.getString("fraza", true));
  if (sub === "pause") return manager.pause(interaction);
  if (sub === "skip") return manager.skip(interaction);
  if (sub === "stop") return manager.stop(interaction);
  if (sub === "volume") return manager.volume(interaction, interaction.options.getInteger("poziom", true));
  if (sub === "queue") return manager.showQueue(interaction);
}
