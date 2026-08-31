import type { ReactNode } from "react";

type Props = {
  loading?: boolean;
  error?: string | null;
  empty?: boolean;
  emptyText?: string;
  children?: ReactNode;
};

export function EmptyState({ loading, error, empty, emptyText = "Brak danych.", children }: Props) {
  if (loading) {
    return (
      <div className="flex items-center gap-3 py-8 text-sm text-forest-moss">
        <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-forest-accent" />
        Ładowanie…
      </div>
    );
  }
  if (error) {
    return (
      <div className="rounded-xl border border-[#5a2828] bg-[#3a1616]/40 px-4 py-3 text-sm text-[#e0a0a0]">
        {error}
      </div>
    );
  }
  if (empty) {
    return (
      <div className="rounded-xl border border-dashed border-forest-border px-4 py-10 text-center text-sm text-forest-moss">
        {emptyText}
      </div>
    );
  }
  return <>{children}</>;
}
