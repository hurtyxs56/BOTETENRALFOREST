import Link from "next/link";
import { formatPlaytime, skinUrl } from "@/lib/format";
import type { MinecraftPlayer } from "@/lib/types";
import { StatusBadge } from "./StatusBadge";

type Props = {
  player: Pick<MinecraftPlayer, "nick" | "rank" | "online" | "playtimeMs" | "kills" | "deaths">;
  href?: string;
};

export function PlayerCard({ player, href }: Props) {
  const body = (
    <article className="forest-card flex items-center gap-3 !p-3 transition duration-200 hover:border-forest-accent/40 hover:shadow-glow">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={skinUrl(player.nick, 48)}
        alt={player.nick}
        width={48}
        height={48}
        className="h-12 w-12 rounded-lg bg-[#0c120e] ring-1 ring-white/5"
      />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="truncate font-medium tracking-tight">{player.nick}</p>
          <StatusBadge online={player.online} />
        </div>
        <p className="truncate text-xs text-forest-moss">
          {player.rank} · {formatPlaytime(player.playtimeMs)} · {player.kills} zabójstw
        </p>
      </div>
    </article>
  );

  if (href) {
    return <Link href={href}>{body}</Link>;
  }
  return body;
}
