import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "./AuthContext";
import type { BookResult } from "./types";
import { API } from "./api";
import "./HomePage.css";

/* ---------- EDIT THIS DATA ---------- */
// Put your pictures in public/images and use paths like "/images/book1.jpg"

interface Slide {
  title: string;
  subtitle: string;
  image: string;
}

const slides: Slide[] = [
  {
    title: "Every Kenyan bookstore, one search",
    subtitle: "Compare prices and find the book you want",
    image: "/images/banner1.jpg",
  },
  {
    title: "Back to school",
    subtitle: "Textbooks and revision guides from stores near you",
    image: "/images/banner2.jpg",
  },
  {
    title: "Kenyan voices",
    subtitle: "Discover stories from authors at home",
    image: "/images/banner3.jpg",
  },
];

type Category = { id: number; name: string; slug: string };

const kes = (n: number) => `KES ${n.toLocaleString("en-KE")}`;

// Lowest price across the stores that still have the book in stock
function lowestPrice(book: BookResult): number | null {
  const prices = book.stores
    .filter((s) => s.stock > 0)
    .map((s) => Number(s.price));
  return prices.length ? Math.min(...prices) : null;
}
const categoryLink = (slug: string) =>
  `/search?category=${encodeURIComponent(slug)}`;

/* ---------- COMPONENTS ---------- */

function BookCard({ book }: { book: BookResult }) {
  const price = lowestPrice(book);
  const count = book.stores.length;
  return (
    <Link className="hp-card" to={`/book/${book.id}`}>
      {book.cover ? (
        <img
          className="hp-cover"
          src={book.cover?.replace("/upload/v1/media/", "/upload/media/")}
          alt={`Cover of ${book.title}`}
          loading="lazy"
        />
      ) : (
        <div className="hp-cover" aria-hidden>
          <span>{book.title}</span>
        </div>
      )}
      <div className="hp-card-info">
        <p className="hp-card-title">{book.title}</p>
        <p className="hp-card-author">{book.author}</p>
        {price !== null && <p className="hp-card-price">From {kes(price)}</p>}
        <p className="hp-card-stores">
          {count} {count === 1 ? "store" : "stores"}
        </p>
      </div>
    </Link>
  );
}

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="hp-section">
      <header className="hp-section-head">
        <h2>{title}</h2>
        <Link to="/search">See all</Link>
      </header>
      {children}
    </section>
  );
}

export default function HomePage() {
  const { user, ready } = useAuth();
  const displayName = user ? user.last_name?.trim() || user.username : "";
  const [active, setActive] = useState(0);
  const [books, setBooks] = useState<BookResult[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    (async () => {
      try {
        const res = await fetch(`${API}/books/search/`, {
          signal: controller.signal,
        });
        if (!res.ok) throw new Error("Request failed");
        setBooks(await res.json());
      } catch {
        if (!controller.signal.aborted)
          setError("Could not load books. Is Django running?");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    })();
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    fetch(`${API}/categories/`, { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => setCategories(Array.isArray(data) ? data : []))
      .catch(() => {});
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const t = setInterval(
      () => setActive((i) => (i + 1) % slides.length),
      5000,
    );
    return () => clearInterval(t);
  }, []);

  const go = (d: number) =>
    setActive((i) => (i + d + slides.length) % slides.length);
  const slide = slides[active];

  return (
    <div className="hp-page">
      {ready && user && (
        <div className="hp-welcome">
          <h2>Welcome back, {displayName}</h2>
          <p>
            {user.is_store_owner ? (
              <>
                Your shelves are waiting.{" "}
                <Link to="/dashboard">Check your orders and listings</Link>
              </>
            ) : (
              <>
                To your literary haven!! Get your next read{" "}
                <Link to="/search">with one click😉</Link>.
              </>
            )}
          </p>
        </div>
      )}

      <div className="hp-hero">
        <aside className="hp-cats" aria-label="Categories">
          <p className="hp-cats-title">Browse categories</p>
          {categories.length === 0 && (
            <p className="hp-cats-empty">Categories coming soon</p>
          )}
          {categories.map((c) => (
            <Link key={c.id} to={categoryLink(c.slug)}>
              {c.name}
              <span aria-hidden>›</span>
            </Link>
          ))}
        </aside>

        <div
          className="hp-carousel"
          style={{
            backgroundImage: `url(${slide.image}), linear-gradient(135deg, #2e2118, #8a3a0e)`,
          }}
        >
          <div className="hp-carousel-text">
            <h1>{slide.title}</h1>
            <p>{slide.subtitle}</p>
            <Link to="/search" className="hp-cta">
              Browse books
            </Link>
          </div>
          <button
            className="hp-arrow hp-left"
            onClick={() => go(-1)}
            aria-label="Previous slide"
          >
            ‹
          </button>
          <button
            className="hp-arrow hp-right"
            onClick={() => go(1)}
            aria-label="Next slide"
          >
            ›
          </button>
          <div className="hp-dots">
            {slides.map((_, i) => (
              <button
                key={i}
                className={i === active ? "on" : ""}
                onClick={() => setActive(i)}
                aria-label={`Slide ${i + 1}`}
              />
            ))}
          </div>
        </div>
      </div>

      <main className="hp-content">
        {categories.length > 0 && (
          <Section title="Browse by genre">
            <div className="hp-genres">
              {categories.map((c) => (
                <Link key={c.id} to={categoryLink(c.slug)}>
                  {c.name}
                </Link>
              ))}
            </div>
          </Section>
        )}

        <Section title="Available now">
          {loading && <p>Loading books...</p>}
          {error && <p className="hp-error">{error}</p>}
          {!loading && !error && books.length === 0 && (
            <p>No books are listed yet.</p>
          )}
          <div className="hp-grid">
            {books.slice(0, 12).map((b) => (
              <BookCard key={b.id} book={b} />
            ))}
          </div>
        </Section>
      </main>

      <footer className="hp-footer">
        © {new Date().getFullYear()} Fridah Bookelle. All rights reserved.
      </footer>
    </div>
  );
}
