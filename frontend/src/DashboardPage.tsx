import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiFetch } from "./api";
import { useAuth } from "./AuthContext";
import OwnerOrders from "./OwnerOrders";
import OwnerListings from "./OwnerListings";
import type { Order, OwnerListing } from "./types";
import "./Dashboard.css";

type Tab = "orders" | "listings";

function asList<T>(data: unknown): T[] {
  if (Array.isArray(data)) return data as T[];
  const results = (data as { results?: T[] } | null)?.results;
  return results ?? [];
}

export default function DashboardPage() {
  const { user, ready } = useAuth();
  const [tab, setTab] = useState<Tab>("orders");
  const [orders, setOrders] = useState<Order[]>([]);
  const [listings, setListings] = useState<OwnerListing[]>([]);

  // Refresh the summary tiles whenever the owner switches tab
  useEffect(() => {
    if (!user?.is_store_owner) return;
    let cancelled = false;
    (async () => {
      const [o, l] = await Promise.all([
        apiFetch("/owner/orders/"),
        apiFetch("/owner/listings/"),
      ]);
      const oData = o.ok ? asList<Order>(await o.json()) : null;
      const lData = l.ok ? asList<OwnerListing>(await l.json()) : null;
      if (cancelled) return;
      if (oData) setOrders(oData);
      if (lData) setListings(lData);
    })().catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [tab, user]);

  if (!ready) return <div className="container">Loading...</div>;

  if (!user) {
    return (
      <div className="container" style={{ maxWidth: 900 }}>
        <p>
          Please <Link to="/login">log in</Link>.
        </p>
      </div>
    );
  }

  if (!user.is_store_owner) {
    return (
      <div className="container" style={{ maxWidth: 900 }}>
        <div className="alert alert-warning">
          This page is for store owners only.
        </div>
      </div>
    );
  }

  const store = user.stores?.[0];
  const toProcess = orders.filter(
    (o) => o.status === "confirmed" || o.status === "pending",
  ).length;
  const ready_ = orders.filter((o) => o.status === "ready").length;
  const activeListings = listings.filter((l) => l.stock > 0).length;
  const lowStock = listings.filter((l) => l.stock <= 3).length;

  return (
    <div className="db-page">
      <aside className="db-side">
        <div className="db-brand">
          <span>Store dashboard</span>
          <strong>{store?.name ?? "My store"}</strong>
          {store && <small>{store.town}</small>}
        </div>

        <nav aria-label="Dashboard sections">
          <button
            className={tab === "orders" ? "on" : ""}
            onClick={() => setTab("orders")}
          >
            Orders
            {toProcess > 0 && <span className="db-dot">{toProcess}</span>}
          </button>
          <button
            className={tab === "listings" ? "on" : ""}
            onClick={() => setTab("listings")}
          >
            My listings
          </button>
        </nav>

        <Link to="/" className="db-exit">
          ← Back to the shop
        </Link>
      </aside>

      <main className="db-main">
        <h1>{tab === "orders" ? "Orders" : "My listings"}</h1>

        <section className="db-stats" aria-label="Summary">
          <div className={toProcess > 0 ? "db-stat db-alert" : "db-stat"}>
            <span>To process</span>
            <strong>{toProcess}</strong>
          </div>
          <div className="db-stat">
            <span>Ready for delivery</span>
            <strong>{ready_}</strong>
          </div>
          <div className="db-stat">
            <span>Books on sale</span>
            <strong>{activeListings}</strong>
          </div>
          <div className={lowStock > 0 ? "db-stat db-warn" : "db-stat"}>
            <span>Low or out of stock</span>
            <strong>{lowStock}</strong>
          </div>
        </section>

        {tab === "orders" && <OwnerOrders />}
        {tab === "listings" && <OwnerListings />}
      </main>
    </div>
  );
}
