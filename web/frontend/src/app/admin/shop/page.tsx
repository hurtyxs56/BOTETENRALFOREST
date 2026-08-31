"use client";

import { useState } from "react";
import { EmptyState } from "@/components/EmptyState";
import { ForestCard } from "@/components/ForestCard";
import { apiDelete, apiPost, pickList } from "@/lib/api";
import { formatMoney } from "@/lib/format";
import { useQuery } from "@/lib/useQuery";
import type { Product } from "@/lib/types";

export default function AdminShopPage() {
  const query = useQuery<{ products?: Product[] }>("/shop/products?scope=all");
  const products = pickList<Product>(query.data, ["products"]);
  const [form, setForm] = useState({
    name: "",
    slug: "",
    description: "",
    price: "10",
    currency: "PLN",
    imageUrl: "",
    category: "rangi",
    mcCommand: "",
    active: true
  });
  const [error, setError] = useState<string | null>(null);

  async function create() {
    setError(null);
    try {
      await apiPost("/shop/products", { ...form, price: Number(form.price) });
      setForm((prev) => ({ ...prev, name: "", slug: "", description: "", mcCommand: "" }));
      await query.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Nie udało się dodać produktu");
    }
  }

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <ForestCard title="Produkty">
        <EmptyState loading={query.loading} error={query.error} empty={products.length === 0} emptyText="Brak produktów.">
          <ul className="space-y-3">
            {products.map((product) => (
              <li key={product.id} className="rounded-lg border border-forest-border p-3">
                <p className="font-medium">{product.name}</p>
                <p className="text-sm text-forest-moss">{product.category}</p>
                <p className="text-forest-gold">{formatMoney(product.price, product.currency)}</p>
                <button
                  type="button"
                  className="btn-danger mt-3"
                  onClick={async () => {
                    try {
                      await apiDelete(`/shop/products/${product.id}`);
                      await query.reload();
                    } catch (err) {
                      setError(err instanceof Error ? err.message : "Nie udało się usunąć produktu");
                    }
                  }}
                >
                  Usuń
                </button>
              </li>
            ))}
          </ul>
        </EmptyState>
      </ForestCard>
      <ForestCard title="Nowy produkt">
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            void create();
          }}
        >
          <input className="field" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Nazwa" required />
          <input className="field" value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} placeholder="slug" required />
          <textarea className="field min-h-20" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Opis" required />
          <input className="field" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} placeholder="Cena" />
          <input className="field" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} placeholder="Kategoria" />
          <input className="field" value={form.imageUrl} onChange={(e) => setForm({ ...form, imageUrl: e.target.value })} placeholder="URL grafiki" />
          <input className="field" value={form.mcCommand} onChange={(e) => setForm({ ...form, mcCommand: e.target.value })} placeholder="Komenda Minecraft" />
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} /> Aktywny
          </label>
          {error && <p className="text-sm text-[#e0a0a0]">{error}</p>}
          <button type="submit" className="btn-accent">
            Dodaj produkt
          </button>
        </form>
      </ForestCard>
    </div>
  );
}
