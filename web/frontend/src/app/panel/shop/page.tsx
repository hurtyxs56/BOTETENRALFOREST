"use client";

import { useState } from "react";
import { EmptyState } from "@/components/EmptyState";
import { ForestCard } from "@/components/ForestCard";
import { apiPost, pickList, pickObject } from "@/lib/api";
import { formatDatePL, formatMoney } from "@/lib/format";
import { useQuery } from "@/lib/useQuery";
import type { AccountLink, Order, Product } from "@/lib/types";

export default function PanelShopPage() {
  const productsQuery = useQuery<{ products?: Product[] }>("/shop/products");
  const ordersQuery = useQuery<{ orders?: Order[] }>("/shop/orders");
  const link = useQuery<{ link?: AccountLink | null }>("/link/status");
  const products = pickList<Product>(productsQuery.data, ["products"]);
  const orders = pickList<Order>(ordersQuery.data, ["orders"]);
  const nick = pickObject<AccountLink>(link.data, ["link"])?.minecraftNick || "";
  const [message, setMessage] = useState<string | null>(null);

  async function order(productId: string) {
    setMessage(null);
    try {
      await apiPost("/shop/orders", { productId, minecraftNick: nick || undefined });
      setMessage("Zamówienie zostało złożone.");
      await ordersQuery.reload();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Nie udało się złożyć zamówienia");
    }
  }

  return (
    <div className="space-y-6">
      {message && <p className="text-sm text-forest-gold">{message}</p>}
      <EmptyState loading={productsQuery.loading} error={productsQuery.error} empty={products.length === 0} emptyText="Brak produktów.">
        <div className="grid gap-4 md:grid-cols-3">
          {products.map((product) => (
            <ForestCard key={product.id} title={product.name}>
              <p className="text-sm text-forest-moss">{product.description}</p>
              <p className="mt-3 font-serif text-xl text-forest-gold">{formatMoney(product.price, product.currency)}</p>
              <button type="button" className="btn-accent mt-4 w-full" onClick={() => void order(product.id)}>
                Kup
              </button>
            </ForestCard>
          ))}
        </div>
      </EmptyState>
      <ForestCard title="Twoje zamówienia">
        <EmptyState loading={ordersQuery.loading} error={ordersQuery.error} empty={orders.length === 0} emptyText="Brak zamówień.">
          <div className="overflow-x-auto text-sm">
            <table className="w-full text-left">
              <thead className="text-forest-moss">
                <tr>
                  <th className="pb-2">Produkt</th>
                  <th className="pb-2">Kwota</th>
                  <th className="pb-2">Status</th>
                  <th className="pb-2">Data</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((row) => (
                  <tr key={row.id} className="border-t border-forest-border">
                    <td className="py-2">{row.product?.name || row.productId}</td>
                    <td>{formatMoney(row.amount, row.currency)}</td>
                    <td>{row.status}</td>
                    <td>{formatDatePL(row.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </EmptyState>
      </ForestCard>
    </div>
  );
}
