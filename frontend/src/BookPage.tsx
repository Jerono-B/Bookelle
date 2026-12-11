import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useCart } from "./CartContext";
import type { BookResult } from "./types";
import { API } from "./api";
import "./SearchPage.css";

function prettify(slug: string) {
  return slug
    .split("-")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

export default function BookPage() {
  const { id } = useParams();
  const cart = useCart();
  const [book, setBook] = useState<BookResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [justAdded, setJustAdded] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    fetch(`${API}/books/${id}/`)
      .then(async (res) => {
        if (res.status === 404) throw new Error("We couldn't find that book.");
        if (!res.ok) throw new Error("Could not load this book.");
        return res.json();
      })
      .then((data) => {
        if (!cancelled) setBook(data);
      })
      .catch((e: Error) => {
        if (!cancelled)
          setError(
            e.message || "Could not reach the server. Is Django running?",
          );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  function addToCart(b: BookResult, s: BookResult["stores"][number]) {
    cart.add({
      listingId: s.id,
      storeId: s.store_id,
      storeName: s.store_name,
      town: s.town,
      title: b.title,
      price: s.price,
      stock: s.stock,
    });
    setJustAdded(s.id);
    setTimeout(() => setJustAdded((cur) => (cur === s.id ? null : cur)), 1500);
  }

  const prices = book ? book.stores.map((s) => Number(s.price)) : [];
  const lowest = prices.length ? Math.min(...prices) : null;

  const genreText =
    book?.genres || (book?.category ? prettify(book.category) : "");
  const published = book?.publication_date
    ? new Date(`${book.publication_date}T00:00:00`).toLocaleDateString(
        "en-US",
        {
          year: "numeric",
          month: "long",
          day: "numeric",
        },
      )
    : "";
  const details: [string, string][] = book
    ? (
        [
          ["Full book name", book.title],
          ["Author name", book.author],
          ["Book genre", genreText],
          ["Series", book.series ?? ""],
          ["ISBN", book.isbn],
          ["ASIN", book.asin ?? ""],
          ["Edition language", book.language ?? ""],
          ["Date of publication", published],
        ] as [string, string][]
      ).filter(([, value]) => value)
    : [];

  return (
    <div className="sp-page sp-plain">
      <div className="sp-wrap sp-body">
        <Link to="/search" className="sp-back">
          ← Back to search
        </Link>

        {loading && <div className="sp-skeleton" aria-label="Loading book" />}
        {error && <div className="sp-alert">{error}</div>}

        {book && (
          <article className="sp-book sp-detail">
            {book.cover ? (
              <img
                className="sp-cover"
                src={book.cover?.replace("/upload/v1/media/", "/upload/media/")}
                alt={`Cover of ${book.title}`}
              />
            ) : (
              <div className="sp-cover sp-cover-empty" aria-hidden>
                <span>{book.title}</span>
              </div>
            )}

            <div className="sp-info">
              <h1>{book.title}</h1>
              <p className="sp-author">by {book.author}</p>

              <h2 className="sp-sub">
                {book.title} by {book.author} – Details
              </h2>
              <dl className="sp-details">
                {details.map(([label, value]) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>

              {book.description && (
                <>
                  <h2 className="sp-sub">About this book</h2>
                  <p className="sp-about">{book.description}</p>
                </>
              )}

              <h2 className="sp-sub">
                {book.stores.length === 0
                  ? "Not in stock right now"
                  : `Available at ${book.stores.length} ${book.stores.length === 1 ? "store" : "stores"}`}
              </h2>

              {book.stores.length === 0 ? (
                <p className="sp-storecount">
                  No store has this book in stock at the moment. Please check
                  again later.
                </p>
              ) : (
                <ul className="sp-stores">
                  {book.stores.map((s) => (
                    <li key={s.id}>
                      <div className="sp-store">
                        <strong>{s.store_name}</strong>
                        <span>{s.town}</span>
                      </div>
                      <div className="sp-offer">
                        <span className="sp-price">
                          KES {Number(s.price).toLocaleString("en-KE")}
                        </span>
                        {book.stores.length > 1 &&
                          Number(s.price) === lowest && (
                            <span className="sp-tag">Lowest price</span>
                          )}
                        <span
                          className={
                            s.stock <= 3 ? "sp-stock sp-low" : "sp-stock"
                          }
                        >
                          {s.stock <= 3
                            ? `Only ${s.stock} left`
                            : `${s.stock} in stock`}
                        </span>
                      </div>
                      <button
                        className={
                          justAdded === s.id ? "sp-btn sp-added" : "sp-btn"
                        }
                        onClick={() => addToCart(book, s)}
                      >
                        {justAdded === s.id ? "Added ✓" : "Add to cart"}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </article>
        )}
      </div>
    </div>
  );
}
