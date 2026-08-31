"use client";

import Link from "next/link";
import { EmptyState } from "@/components/EmptyState";
import { ForestCard } from "@/components/ForestCard";
import { PageHeader } from "@/components/PageHeader";
import { formatMoney } from "@/lib/format";
import { pickList } from "@/lib/api";
import { useQuery } from "@/lib/useQuery";
import type { Product } from "@/lib/types";

export default function ShopPage() {
  const query = useQuery<{ products?: Product[] }>("/shop/products");
  const products = pickList<Product>(query.data, ["products"]);

  return (
    <div className="space-y-6">
      <PageHeader kicker="Store" title="Sklep" subtitle="Rangi, kosmetyki i przedmioty. Zakup realizujesz po zalogowaniu w panelu." />
      <EmptyState loading={query.loading} error={query.error} empty={products.length === 0} emptyText="Brak aktywnych produktów.">
        <div className="grid gap-4 md:grid-cols-3">
          {products.map((product) => (
            <ForestCard key={product.id} title={product.name}>
              {product.imageUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={product.imageUrl} alt="" className="mb-3 h-36 w-full rounded-lg object-cover" />
              )}
              <p className="text-xs uppercase tracking-wide text-forest-moss">{product.category}</p>
              <p className="mt-2 text-sm text-forest-moss">{product.description}</p>
              <p className="product-price mt-4">{formatMoney(product.price, product.currency)}</p>
              <Link href="/panel/shop" className="btn-accent mt-4 w-full">
                Kup w panelu
              </Link>
            </ForestCard>
          ))}
        </div>
      </EmptyState>
    </div>
  );
}
