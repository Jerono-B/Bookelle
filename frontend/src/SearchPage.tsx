import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import type { BookResult, Suggestion } from "./types";
import { API } from "./api";
import "./SearchPage.css";

type Category = { id: number; name: string; slug: string };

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
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [searched, setSearched] = useState(false);

  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

  // Categories for the chips row
  useEffect(() => {
    fetch(`${API}/categories/`)
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => setCategories(Array.isArray(data) ? data : []))
      .catch(() => {});
  }, []);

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

  // Runs on arrival and whenever the link changes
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
  const activeCategoryName =
    categories.find((c) => c.slug === urlCategory)?.name ??
    (urlCategory ? prettify(urlCategory) : "");

  return (
    <div className="sp-page">
      {/* ---- Search banner ---- */}
      <section className="sp-banner">
        <div className="sp-wrap">
          <h1>{activeCategoryName ? activeCategoryName : "Find a book"}</h1>
          <p>
            {activeCategoryName
              ? "Every book in this category, with prices from bookstores across Kenya."
              : "Search by title, author or ISBN, and order them with one click from any  bookstores across Kenya."}
          </p>

          <div ref={boxRef} className="sp-searchbox">
            <form onSubmit={onSubmit} className="sp-form" role="search">
              <input
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setOpen(true);
                }}
                onFocus={() => setOpen(true)}
                onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
                placeholder="Search by title, author or ISBN"
                autoComplete="off"
                aria-label="Search books"
              />
              <button type="submit">Search</button>
            </form>

            {open && shown.length > 0 && (
              <div className="sp-suggest">
                {shown.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => pick(s.title)}
                  >
                    <strong>{s.title}</strong>
                    <span> · {s.author}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      <div className="sp-wrap sp-body">
        {/* ---- Category chips ---- */}
        {categories.length > 0 && (
          <nav className="sp-chips" aria-label="Categories">
            <Link to="/search" className={!urlCategory ? "on" : ""}>
              All books
            </Link>
            {categories.map((c) => (
              <Link
                key={c.id}
                to={`/search?category=${encodeURIComponent(c.slug)}`}
                className={urlCategory === c.slug ? "on" : ""}
              >
                {c.name}
              </Link>
            ))}
          </nav>
        )}

        {/* ---- Status ---- */}
        {error && <div className="sp-alert">{error}</div>}

        {loading && (
          <div aria-label="Loading results">
            {[0, 1, 2].map((i) => (
              <div key={i} className="sp-skeleton" />
            ))}
          </div>
        )}

        {searched && !loading && !error && (
          <p className="sp-count">
            {books.length === 0
              ? urlCategory
                ? "No books in this category are in stock right now."
                : "No stores have that book. Try a different title or author."
              : `${books.length} ${books.length === 1 ? "book" : "books"} found`}
          </p>
        )}

        {/* ---- Results: one card per book ---- */}
        {!loading &&
          books.map((book) => {
            const prices = book.stores.map((s) => Number(s.price));
            const lowest = prices.length ? Math.min(...prices) : null;
            const count = book.stores.length;
            return (
              <article key={book.id} className="sp-book sp-result">
                {book.cover ? (
                  <img
                    className="sp-cover"
                   src={book.cover?.replace("/upload/v1/media/", "/upload/media/")}
                    alt={`Cover of ${book.title}`}
                    loading="lazy"
                  />
                ) : (
                  <div className="sp-cover sp-cover-empty" aria-hidden>
                    <span>{book.title}</span>
                  </div>
                )}

                <div className="sp-info">
                  <h2>{book.title}</h2>
                  <p className="sp-author">by {book.author}</p>
                  <p className="sp-isbn">ISBN {book.isbn}</p>
                  <div className="sp-meta">
                    {lowest !== null && (
                      <span className="sp-from">
                        From KES {lowest.toLocaleString("en-KE")}
                      </span>
                    )}
                    <span className="sp-storecount">
                      in stock at {count} {count === 1 ? "store" : "stores"}
                    </span>
                  </div>
                  <Link to={`/book/${book.id}`} className="sp-view">
                    View
                  </Link>
                </div>
              </article>
            );
          })}
      </div>
    </div>
  );
}
