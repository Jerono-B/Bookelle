import { useState } from "react";
import type { FormEvent } from "react";
import type { BookResult } from "./types";

const API = "http://127.0.0.1:8000/api";

export default function App() {
  const [query, setQuery] = useState("");
  const [books, setBooks] = useState<BookResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [searched, setSearched] = useState(false);

  async function search(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await fetch(
        `${API}/books/search/?q=${encodeURIComponent(query)}`,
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

  return (
    <>
      <nav className="navbar bk-navbar mb-4">
        <div className="container">
          <span className="navbar-brand mb-0 h1">Bookelle</span>
        </div>
      </nav>

      <div className="container" style={{ maxWidth: 760 }}>
        <form onSubmit={search} className="input-group mb-4">
          <input
            className="form-control form-control-lg"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by title, author or ISBN"
          />
          <button type="submit" className="btn btn-bk px-4">
            Search
          </button>
        </form>

        {loading && <p>Searching...</p>}
        {error && <div className="alert alert-danger">{error}</div>}
        {searched && !loading && books.length === 0 && (
          <p>No stores have that book.</p>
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
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
