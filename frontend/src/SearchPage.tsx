import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useCart } from "./CartContext";
import type { BookResult, Suggestion } from "./types";

import { API } from "./api";

function prettify(slug: string) {
  return slug
    .split("-")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

export default function SearchPage() {
  const [params] = useSearchParams();
  const urlQuery = params.get("q") ?? "";
  const urlCategory = params.get("category") ?? "";

  const [query, setQuery] = useState(urlQuery);
  const [books, setBooks] = useState<BookResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [searched, setSearched] = useState(false);
  const cart = useCart();

  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

  // Ask Django for suggestions, 250ms after the user stops typing
  useEffect(() => {
    if (query.trim().length < 2) return;

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `${API}/books/suggest/?q=${encodeURIComponent(query.trim())}`,
          { signal: controller.signal },
        );
        if (res.ok) setSuggestions(await res.json());
      } catch {
        // ignore: cancelled or server unreachable
      }
    }, 250);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  // Close the dropdown when clicking outside the search box
  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  async function runSearch(term: string, category: string) {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(
        `${API}/books/search/?q=${encodeURIComponent(term)}&category=${encodeURIComponent(category)}`,
      );
      if (!res.ok) throw new Error("Search failed");
      setBooks(await res.json());
      setSearched(true);
    } catch {
      setError("Could not reach the server. Is Django running?");
    } finally {
      setLoading(false);
    }
  }

  // Runs on arrival and whenever the link changes (home page category or genre click)
  useEffect(() => {
    setQuery(urlQuery);
    runSearch(urlQuery, urlCategory);
  }, [urlQuery, urlCategory]);

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    setOpen(false);
    runSearch(query, urlCategory);
  }

  function pick(title: string) {
    setQuery(title);
    setOpen(false);
    runSearch(title, urlCategory);
  }

  const shown = query.trim().length >= 2 ? suggestions : [];

  return (
    <div>
      <div className="container" style={{ maxWidth: 760 }}>
        <div ref={boxRef} className="position-relative mb-3">
          <form onSubmit={onSubmit} className="input-group">
            <input
              className="form-control form-control-lg"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setOpen(true);
              }}
              onFocus={() => setOpen(true)}
              onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
              placeholder="Search by title, author or ISBN"
              autoComplete="off"
            />
            <button type="submit" className="btn btn-bk px-4">
              Search
            </button>
          </form>

          {open && shown.length > 0 && (
            <div
              className="list-group position-absolute w-100 shadow"
              style={{ zIndex: 10 }}
            >
              {shown.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  className="list-group-item list-group-item-action bk-suggestion"
                  onClick={() => pick(s.title)}
                >
                  <strong>{s.title}</strong>
                  <span className="small"> · {s.author}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {urlCategory && (
          <p className="mb-3">
            Browsing <strong>{prettify(urlCategory)}</strong> ·{" "}
            <Link to="/search">Show all books</Link>
          </p>
        )}

        {loading && <p>Searching...</p>}
        {error && <div className="alert alert-danger">{error}</div>}
        {searched && !loading && books.length === 0 && (
          <p>
            {urlCategory
              ? "No books in this category are in stock right now."
              : "No stores have that book."}
          </p>
        )}

        {books.map((book) => (
          <div key={book.id} className="card bk-card mb-3">
            <div className="card-header bk-card-header">
              <h5 className="mb-0">{book.title}</h5>
              <small>by {book.author}</small>
            </div>
            <div className="card-body py-2">
              {book.stores.map((s) => (
                <div
                  key={s.id}
                  className="bk-store-row d-flex justify-content-between align-items-center py-2"
                >
                  <div>
                    <strong>{s.store_name}</strong>
                    <div className="small">{s.town}</div>
                  </div>
                  <div className="text-end">
                    <span className="badge bk-price fs-6">KES {s.price}</span>
                    <div className="small">{s.stock} left</div>
                    <button
                      className="btn btn-sm btn-bk mt-1"
                      onClick={() =>
                        cart.add({
                          listingId: s.id,
                          storeId: s.store_id,
                          storeName: s.store_name,
                          town: s.town,
                          title: book.title,
                          price: s.price,
                          stock: s.stock,
                        })
                      }
                    >
                      Add to cart
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
