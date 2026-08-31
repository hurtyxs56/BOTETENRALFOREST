type Props = {
  online?: boolean;
  label?: string;
  tone?: "ok" | "warn" | "bad" | "neutral";
};

const tones: Record<NonNullable<Props["tone"]>, string> = {
  ok: "bg-[#16351f] text-[#8fd19f] border border-[#2d5a3a]",
  warn: "bg-[#3a3010] text-[#e6d48a] border border-[#5a4a18]",
  bad: "bg-[#3a1616] text-[#e0a0a0] border border-[#5a2828]",
  neutral: "bg-[#1a2420] text-forest-moss border border-forest-border"
};

export function StatusBadge({ online, label, tone }: Props) {
  const resolvedTone = tone ?? (online === undefined ? "neutral" : online ? "ok" : "bad");
  const text = label ?? (online === undefined ? "—" : online ? "ONLINE" : "OFFLINE");
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold tracking-[0.12em] ${tones[resolvedTone]}`}>
      <span className="online-dot" />
      {text}
    </span>
  );
}
