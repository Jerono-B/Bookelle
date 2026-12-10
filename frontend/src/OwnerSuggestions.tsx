import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { apiFetch } from "./api";
import type { BookSuggestionItem } from "./types";

async function errorText(res: Response, fallback: string) {
  const data = await res.json().catch(() => null);
  if (!data) return fallback;
  if (typeof data.detail === "string") return data.detail;
  const first = Object.values(data)[0];
  return Array.isArray(first) ? String(first[0]) : fallback;
}

export default function OwnerSuggestions({
  onChanged,
}: {
  onChanged?: () => void;
}) {
  const [suggestions, setSuggestions] = useState<BookSuggestionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [title, setTitle] = useState("");
  const [author, setAuthor] = useState("");
  const [isbn, setIsbn] = useState("");
  const [note, setNote] = useState("");

  async function load() {
    const res = await apiFetch("/book-suggestions/");
    if (res.ok) {
      const data = await res.json();
      setSuggestions(Array.isArray(data) ? data : (data.results ?? []));
    } else {
      setError("Could not load your suggestions.");
    }
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, []);

  async function send(e: FormEvent) {
    e.preventDefault();
    setError("");
    setMessage("");
    const res = await apiFetch("/book-suggestions/", {
      method: "POST",
      body: JSON.stringify({ title, author, isbn, note }),
    });
    if (!res.ok) {
      setError(await errorText(res, "Could not send your suggestion."));
      return;
    }
    setMessage("Thanks! Bookelle will review your suggestion.");
    setTitle("");
    setAuthor("");
    setIsbn("");
    setNote("");
    await load();
    onChanged?.();
  }

  if (loading) return <p>Loading...</p>;

  return (
    <>
      {error && <div className="alert alert-danger">{error}</div>}
      {message && <div className="alert alert-success">{message}</div>}

      <form onSubmit={send} className="card bk-card mb-4">
        <div className="card-header bk-card-header">
          <h5 className="mb-0">Suggest a book</h5>
        </div>
        <div className="card-body">
          <p className="small">
            Can't find a book in the catalogue? Only Bookelle adds books, so
            that each book exists once. Send the details and we'll review them.
            Once approved, you can add it to your store from{" "}
            <strong>My listings</strong>.
          </p>
          <div className="row g-2">
            <div className="col-12 col-md-6">
              <input
                className="form-control"
                placeholder="Title"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>
            <div className="col-12 col-md-6">
              <input
                className="form-control"
                placeholder="Author"
                required
                value={author}
                onChange={(e) => setAuthor(e.target.value)}
              />
            </div>
            <div className="col-12 col-md-6">
              <input
                className="form-control"
                placeholder="ISBN (10 or 13 digits, if you know it)"
                value={isbn}
                onChange={(e) => setIsbn(e.target.value)}
              />
            </div>
            <div className="col-12 col-md-6">
              <input
                className="form-control"
                placeholder="Note (optional)"
                value={note}
                onChange={(e) => setNote(e.target.value)}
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

      <h5 className="mb-2">Your suggestions</h5>
      {suggestions.length === 0 ? (
        <p className="db-empty">You haven't suggested any books yet.</p>
      ) : (
        <ul className="list-group mb-4">
          {suggestions.map((s) => (
            <li
              key={s.id}
              className="list-group-item d-flex justify-content-between align-items-center"
            >
              <span>
                <strong>{s.title}</strong>
                <span className="small"> · {s.author}</span>
                <div className="small text-muted">
                  {new Date(s.created_at).toLocaleDateString()}
                </div>
              </span>
              <span className="badge bk-price" data-status={s.status}>
                {s.status}
              </span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
