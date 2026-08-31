import type { ReactNode } from "react";

type Props = {
  title?: string;
  action?: ReactNode;
  className?: string;
  children: ReactNode;
};

export function ForestCard({ title, action, className = "", children }: Props) {
  return (
    <section className={`forest-card p-5 md:p-6 ${className}`}>
      {(title || action) && (
        <header className="mb-4 flex items-center justify-between gap-3">
          {title ? <h2 className="font-serif text-lg tracking-tight text-forest-text">{title}</h2> : <span />}
          {action}
        </header>
      )}
      {children}
    </section>
  );
}
