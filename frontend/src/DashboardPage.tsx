import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiFetch } from "./api";
import { useAuth } from "./AuthContext";
import OwnerOrders from "./OwnerOrders";
import OwnerListings from "./OwnerListings";
import OwnerSuggestions from "./OwnerSuggestions";
import { LOW_STOCK } from "./ownerConfig";
import type { ListingFilter, OrderFilter } from "./ownerConfig";
import type { BookSuggestionItem, Order, OwnerListing } from "./types";
import "./Dashboard.css";

type Tab = "orders" | "listings" | "suggestions";

function asList<T>(data: unknown): T[] {
  if (Array.isArray(data)) return data as T[];
  const results = (data as { results?: T[] } | null)?.results;
  return results ?? [];
}

export default function DashboardPage() {
  const { user, ready } = useAuth();
  const [tab, setTab] = useState<Tab>("orders");
  const [orderFilter, setOrderFilter] = useState<OrderFilter>("all");
  const [listingFilter, setListingFilter] = useState<ListingFilter>("all");
  const [orders, setOrders] = useState<Order[]>([]);
  const [listings, setListings] = useState<OwnerListing[]>([]);
  const [suggestions, setSuggestions] = useState<BookSuggestionItem[]>([]);

  const isOwner = !!user?.is_store_owner;

  // Loads the numbers shown on the tiles; also called after any change
  const refresh = useCallback(async () => {
    const [o, l, s] = await Promise.all([
      apiFetch("/owner/orders/"),
      apiFetch("/owner/listings/"),
      apiFetch("/book-suggestions/"),
    ]);
    if (o.ok) setOrders(asList<Order>(await o.json()));
    if (l.ok) setListings(asList<OwnerListing>(await l.json()));
    if (s.ok) setSuggestions(asList<BookSuggestionItem>(await s.json()));
  }, []);

  useEffect(() => {
    if (isOwner) refresh().catch(() => {});
  }, [isOwner, refresh]);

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
  const readyCount = orders.filter((o) => o.status === "ready").length;
  const onSale = listings.filter((l) => l.stock > 0).length;
  const lowStock = listings.filter((l) => l.stock < LOW_STOCK).length;
  const pendingSuggestions = suggestions.filter(
    (s) => s.status === "pending",
  ).length;

  function openOrders(filter: OrderFilter) {
    setTab("orders");
    setOrderFilter(filter);
  }
  function openListings(filter: ListingFilter) {
    setTab("listings");
    setListingFilter(filter);
  }

  const filterLabel =
    tab === "orders"
      ? {
          process: "Orders to process",
          ready: "Orders ready for delivery",
          all: "",
        }[orderFilter]
      : tab === "listings"
        ? {
            onsale: "Books on sale",
            low: `Books with fewer than ${LOW_STOCK} copies`,
            all: "",
          }[listingFilter]
        : "";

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
            onClick={() => openOrders("all")}
          >
            Orders
            {toProcess > 0 && <span className="db-dot">{toProcess}</span>}
          </button>
          <button
            className={tab === "listings" ? "on" : ""}
            onClick={() => openListings("all")}
          >
            My listings
          </button>
          <button
            className={tab === "suggestions" ? "on" : ""}
            onClick={() => setTab("suggestions")}
          >
            My suggestions
            {pendingSuggestions > 0 && (
              <span className="db-dot">{pendingSuggestions}</span>
            )}
          </button>
        </nav>
      </aside>

      <main className="db-main">
        <h1>
          {
            {
              orders: "Orders",
              listings: "My listings",
              suggestions: "My suggestions",
            }[tab]
          }
        </h1>

        {tab !== "suggestions" && (
          <section className="db-stats" aria-label="Summary">
            <button
              type="button"
              className={`db-stat${toProcess > 0 ? " db-alert" : ""}${tab === "orders" && orderFilter === "process" ? " on" : ""}`}
              onClick={() => openOrders("process")}
            >
              <span>To process</span>
              <strong>{toProcess}</strong>
              <em>View orders</em>
            </button>
            <button
              type="button"
              className={`db-stat${tab === "orders" && orderFilter === "ready" ? " on" : ""}`}
              onClick={() => openOrders("ready")}
            >
              <span>Ready for delivery</span>
              <strong>{readyCount}</strong>
              <em>View orders</em>
            </button>
            <button
              type="button"
              className={`db-stat${tab === "listings" && listingFilter === "onsale" ? " on" : ""}`}
              onClick={() => openListings("onsale")}
            >
              <span>Books on sale</span>
              <strong>{onSale}</strong>
              <em>View books</em>
            </button>
            <button
              type="button"
              className={`db-stat${lowStock > 0 ? " db-warn" : ""}${tab === "listings" && listingFilter === "low" ? " on" : ""}`}
              onClick={() => openListings("low")}
            >
              <span>Low stock (under {LOW_STOCK})</span>
              <strong>{lowStock}</strong>
              <em>View books</em>
            </button>
          </section>
        )}

        {filterLabel && (
          <p className="db-filterbar">
            Showing: <strong>{filterLabel}</strong>
            <button
              type="button"
              onClick={() =>
                tab === "orders"
                  ? setOrderFilter("all")
                  : setListingFilter("all")
              }
            >
              Show all
            </button>
          </p>
        )}

        {tab === "orders" && (
          <OwnerOrders filter={orderFilter} onChanged={refresh} />
        )}
        {tab === "listings" && (
          <OwnerListings
            filter={listingFilter}
            onChanged={refresh}
            onOpenSuggestions={() => setTab("suggestions")}
          />
        )}
        {tab === "suggestions" && <OwnerSuggestions onChanged={refresh} />}
      </main>
    </div>
  );
}
