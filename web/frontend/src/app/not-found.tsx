import Link from "next/link";

export default function NotFound() {
  return (
    <div className="grid min-h-screen place-items-center px-4 text-center">
      <div>
        <p className="text-sm uppercase tracking-[0.2em] text-forest-moss">404</p>
        <h1 className="mt-2 font-serif text-3xl">Nie znaleziono strony</h1>
        <Link href="/" className="btn-accent mt-6">
          Wróć do Eternal Forest
        </Link>
      </div>
    </div>
  );
}
