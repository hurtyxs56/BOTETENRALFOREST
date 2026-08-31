import { PublicFooter } from "@/components/PublicFooter";
import { PublicNav } from "@/components/PublicNav";

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen">
      <div className="fireflies" aria-hidden>
        <span />
        <span />
        <span />
        <span />
        <span />
        <span />
        <span />
        <span />
      </div>
      <PublicNav />
      <main className="mx-auto w-full max-w-6xl px-4 py-8 md:py-12">{children}</main>
      <PublicFooter />
    </div>
  );
}
