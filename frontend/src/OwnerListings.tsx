import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { apiFetch } from "./api";
import { useAuth } from "./AuthContext";
import type { CatalogBook, OwnerListing, BookSuggestionItem } from "./types";
import { LOW_STOCK } from "./ownerConfig";
import type { ListingFilter } from "./ownerConfig";

async function errorText(res: Response, fallback: string) {
  const data = await res.json().catch(() => null);
  if (!data) return fallback;
  if (typeof data.detail === "string") return data.detail;
  const first = Object.values(data)[0];
  return Array.isArray(first) ? String(first[0]) : fallback;
}

/* ---------- One row of the owner's current listings ---------- */

function ListingRow({
  listing,
  onSaved,
  onError,
}: {
  listing: OwnerListing;
  onSaved: () => void;
  onError: (msg: string) => void;
}) {
  const [price, setPrice] = useState(String(listing.price));
  const [stock, setStock] = useState(String(listing.stock));
  const [saving, setSaving] = useState(false);
  const changed =
    price !== String(listing.price) || stock !== String(listing.stock);

  async function save() {
    setSaving(true);
    onError("");
    const res = await apiFetch(`/owner/listings/${listing.id}/`, {
      method: "PATCH",
      body: JSON.stringify({ price, stock: Number(stock) }),
    });
    setSaving(false);
    if (!res.ok) {
      onError(await errorText(res, "Could not save changes."));
      return;
    }
    onSaved();
  }

  return (
    <tr className={listing.stock < LOW_STOCK ? "db-lowrow" : undefined}>
      <td>
        <strong>{listing.book_title}</strong>
        <div className="small text-muted">{listing.store_name}</div>
      </td>
      <td style={{ width: 130 }}>
        <input
          type="number"
          min="0"
          step="0.01"
          className="form-control form-control-sm"
          value={price}
          onChange={(e) => setPrice(e.target.value)}
          aria-label={`Price for ${listing.book_title}`}
        />
      </td>
      <td style={{ width: 100 }}>
        <input
          type="number"
          min="0"
          className="form-control form-control-sm"
          value={stock}
          onChange={(e) => setStock(e.target.value)}
          aria-label={`Stock for ${listing.book_title}`}
        />
      </td>
      <td style={{ width: 90 }}>
        <button
          className="btn btn-sm btn-bk"
          disabled={!changed || saving}
          onClick={save}
        >
          {saving ? "Saving..." : "Save"}
        </button>
      </td>
    </tr>
  );
}

/* ---------- The tab ---------- */

export default function OwnerListings({
  filter = "all",
  onChanged,
}: {
  filter?: ListingFilter;
  onChanged?: () => void;
}) {
  const { user } = useAuth();
  const stores = user?.stores ?? [];

  const [listings, setListings] = useState<OwnerListing[]>([]);
  const [suggestions, setSuggestions] = useState<BookSuggestionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  // add-listing form
  const [query, setQuery] = useState("");
  const [matches, setMatches] = useState<CatalogBook[]>([]);
  const [selected, setSelected] = useState<CatalogBook | null>(null);
  const [storeId, setStoreId] = useState<number | "">(stores[0]?.id ?? "");
  const [price, setPrice] = useState("");
  const [stock, setStock] = useState("");

  // suggestion form
  const [showSuggest, setShowSuggest] = useState(false);
  const [sTitle, setSTitle] = useState("");
  const [sAuthor, setSAuthor] = useState("");
  const [sIsbn, setSIsbn] = useState("");
  const [sNote, setSNote] = useState("");

  async function loadListings() {
    const res = await apiFetch("/owner/listings/");
    if (res.ok) {
      const data = await res.json();
      setListings(Array.isArray(data) ? data : (data.results ?? []));
    } else {
      setError("Could not load your listings.");
    }
  }

  async function loadSuggestions() {
    const res = await apiFetch("/book-suggestions/");
    if (res.ok) {
      const data = await res.json();
      setSuggestions(Array.isArray(data) ? data : (data.results ?? []));
    }
  }

  useEffect(() => {
    Promise.all([loadListings(), loadSuggestions()]).finally(() =>
      setLoading(false),
    );
  }, []);

  // Keep the store choice valid once the user's stores are known
  useEffect(() => {
    if (storeId === "" && stores.length > 0) setStoreId(stores[0].id);
  }, [stores, storeId]);

  // Search the catalogue 250ms after the owner stops typing
  useEffect(() => {
    if (query.trim().length < 2) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      const res = await apiFetch(
        `/books/?q=${encodeURIComponent(query.trim())}`,
      );
      if (!res.ok || cancelled) return;
      const data = await res.json();
      setMatches(Array.isArray(data) ? data : (data.results ?? []));
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query]);

  const searching = query.trim().length >= 2;
  const shown = searching ? matches.slice(0, 8) : [];
  const listedBookIds = new Set(listings.map((l) => l.book));

  async function addListing(e: FormEvent) {
    e.preventDefault();
    if (!selected || storeId === "") return;
    setError("");
    setMessage("");
    const res = await apiFetch("/owner/listings/", {
      method: "POST",
      body: JSON.stringify({
        store: storeId,
        book: selected.id,
        price,
        stock: Number(stock),
      }),
    });
    if (!res.ok) {
      setError(await errorText(res, "Could not add the listing."));
      return;
    }
    setMessage(`"${selected.title}" is now listed in your store.`);
    setSelected(null);
    setQuery("");
    setMatches([]);
    setPrice("");
    setStock("");
    await loadListings();
    onChanged?.();
  }

  async function sendSuggestion(e: FormEvent) {
    e.preventDefault();
    setError("");
    setMessage("");
    const res = await apiFetch("/book-suggestions/", {
      method: "POST",
      body: JSON.stringify({
        title: sTitle,
        author: sAuthor,
        isbn: sIsbn,
        note: sNote,
      }),
    });
    if (!res.ok) {
      setError(await errorText(res, "Could not send your suggestion."));
      return;
    }
    setMessage("Thanks! Bookelle will review your suggestion.");
    setSTitle("");
    setSAuthor("");
    setSIsbn("");
    setSNote("");
    setShowSuggest(false);
    await loadSuggestions();
  }

  const visible = listings.filter((l) =>
    filter === "onsale"
      ? l.stock > 0
      : filter === "low"
        ? l.stock < LOW_STOCK
        : true,
  );

  if (loading) return <p>Loading...</p>;

  return (
    <>
      {error && <div className="alert alert-danger">{error}</div>}
      {message && <div className="alert alert-success">{message}</div>}

      {/* ---- Add a listing ---- */}
      <div className="card bk-card mb-4">
        <div className="card-header bk-card-header">
          <h5 className="mb-0">Add a book to your store</h5>
        </div>
        <div className="card-body">
          {!selected ? (
            <>
              <input
                className="form-control"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Type a title, author or ISBN"
                autoComplete="off"
                aria-label="Search the catalogue"
              />
              {shown.length > 0 && (
                <div className="list-group mt-2">
                  {shown.map((b) => {
                    const already = listedBookIds.has(b.id);
                    return (
                      <button
                        key={b.id}
                        type="button"
                        disabled={already}
                        className="list-group-item list-group-item-action"
                        onClick={() => setSelected(b)}
                      >
                        <strong>{b.title}</strong>
                        <span className="small">
                          {" "}
                          · {b.author} · ISBN {b.isbn}
                        </span>
                        {already && (
                          <span className="small text-muted">
                            {" "}
                            (already in your store)
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
              {searching && shown.length === 0 && (
                <p className="small mt-2 mb-0">
                  No matching book in the catalogue yet.
                </p>
              )}
              <p className="small mt-3 mb-0">
                Can't find your book?{" "}
                <button
                  type="button"
                  className="btn btn-link btn-sm p-0 align-baseline"
                  onClick={() => setShowSuggest((v) => !v)}
                >
                  Suggest it to Bookelle
                </button>
              </p>
            </>
          ) : (
            <form onSubmit={addListing}>
              <p className="mb-3">
                <strong>{selected.title}</strong>
                <span className="small"> · {selected.author}</span>{" "}
                <button
                  type="button"
                  className="btn btn-link btn-sm p-0"
                  onClick={() => setSelected(null)}
                >
                  Change
                </button>
              </p>
              <div className="row g-2 align-items-end">
                {stores.length > 1 && (
                  <div className="col-12 col-md-4">
                    <label className="form-label small mb-1">Store</label>
                    <select
                      className="form-select"
                      value={storeId}
                      onChange={(e) => setStoreId(Number(e.target.value))}
                    >
                      {stores.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} ({s.town})
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                <div className="col-6 col-md-3">
                  <label className="form-label small mb-1">Price (KES)</label>
                  <input
                    className="form-control"
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                  />
                </div>
                <div className="col-6 col-md-3">
                  <label className="form-label small mb-1">Stock</label>
                  <input
                    className="form-control"
                    type="number"
                    min="0"
                    required
                    value={stock}
                    onChange={(e) => setStock(e.target.value)}
                  />
                </div>
                <div className="col-12 col-md-2">
                  <button
                    type="submit"
                    className="btn btn-bk w-100"
                    disabled={storeId === ""}
                  >
                    Add
                  </button>
                </div>
              </div>
              {stores.length === 0 && (
                <p className="small text-danger mt-2 mb-0">
                  No store is linked to your account.
                </p>
              )}
            </form>
          )}
        </div>
      </div>

      {/* ---- Suggest a book ---- */}
      {showSuggest && (
        <form onSubmit={sendSuggestion} className="card bk-card mb-4">
          <div className="card-header bk-card-header">
            <h5 className="mb-0">Suggest a book</h5>
          </div>
          <div className="card-body">
            <p className="small">
              Only Bookelle adds books to the catalogue, so each book exists
              once. Send the details and we'll review them.
            </p>
            <div className="row g-2">
              <div className="col-12 col-md-6">
                <input
                  className="form-control"
                  placeholder="Title"
                  required
                  value={sTitle}
                  onChange={(e) => setSTitle(e.target.value)}
                />
              </div>
              <div className="col-12 col-md-6">
                <input
                  className="form-control"
                  placeholder="Author"
                  required
                  value={sAuthor}
                  onChange={(e) => setSAuthor(e.target.value)}
                />
              </div>
              <div className="col-12 col-md-6">
                <input
                  className="form-control"
                  placeholder="ISBN (10 or 13 digits, if you know it)"
                  value={sIsbn}
                  onChange={(e) => setSIsbn(e.target.value)}
                />
              </div>
              <div className="col-12 col-md-6">
                <input
                  className="form-control"
                  placeholder="Note (optional)"
                  value={sNote}
                  onChange={(e) => setSNote(e.target.value)}
                />
              </div>
              <div className="col-12">
                <button type="submit" className="btn btn-bk">
                  Send suggestion
                </button>
              </div>
            </div>
          </div>
        </form>
      )}

      {/* ---- Current listings ---- */}
      <h5 className="mb-2">My listings</h5>
      {visible.length === 0 ? (
        <p className="db-empty">
          {listings.length === 0
            ? "You haven't listed any books yet."
            : "No books in this view."}
        </p>
      ) : (
        <div className="table-responsive mb-4">
          <table className="table align-middle">
            <thead>
              <tr>
                <th>Book</th>
                <th>Price (KES)</th>
                <th>Stock</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {visible.map((l) => (
                <ListingRow
                  key={l.id}
                  listing={l}
                  onSaved={async () => {
                    await loadListings();
                    onChanged?.();
                  }}
                  onError={setError}
                />
              ))}
            </tbody>
          </table>
          <p className="small mb-0">
            To stop selling a book, set its stock to 0. Rows marked in amber
            have fewer than {LOW_STOCK} copies left.
          </p>
        </div>
      )}

      {/* ---- Suggestions the owner has sent ---- */}
      {suggestions.length > 0 && (
        <>
          <h5 className="mb-2">My suggestions</h5>
          <ul className="list-group mb-4">
            {suggestions.map((s) => (
              <li
                key={s.id}
                className="list-group-item d-flex justify-content-between align-items-center"
              >
                <span>
                  <strong>{s.title}</strong>
                  <span className="small"> · {s.author}</span>
                </span>
                <span className="badge bk-price" data-status={s.status}>
                  {s.status}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
