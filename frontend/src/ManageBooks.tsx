import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import { apiFetch } from "./api";
import { asList, errorText, sendForm } from "./manageApi";
import { lookupIsbn } from "./isbnLookup";
import type { AdminBook, AdminCategory } from "./types";

const blank = {
  title: "",
  author: "",
  isbn: "",
  category: "",
  description: "",
  genres: "",
  series: "",
  asin: "",
  language: "English",
  publication_date: "",
};

export default function ManageBooks({
  onlyUncategorised = false,
  onChanged,
}: {
  onlyUncategorised?: boolean;
  onChanged?: () => void;
}) {
  const [books, setBooks] = useState<AdminBook[]>([]);
  const [categories, setCategories] = useState<AdminCategory[]>([]);
  const [q, setQ] = useState("");
  const [noCategory, setNoCategory] = useState(onlyUncategorised);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [editing, setEditing] = useState<AdminBook | "new" | null>(null);
  const [form, setForm] = useState(blank);
  const [cover, setCover] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [lookingUp, setLookingUp] = useState(false);
  const [overwrite, setOverwrite] = useState(false);
  const [lookupNote, setLookupNote] = useState("");
  const [foundCover, setFoundCover] = useState("");

  const load = useCallback(async () => {
    const params = new URLSearchParams();
    if (q.trim()) params.set("q", q.trim());
    if (noCategory) params.set("uncategorised", "1");
    const res = await apiFetch(`/manage/books/?${params.toString()}`);
    if (res.ok) setBooks(asList<AdminBook>(await res.json()));
    else setError("Could not load books.");
    setLoading(false);
  }, [q, noCategory]);

  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load]);

  useEffect(() => {
    apiFetch("/manage/categories/")
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => setCategories(asList<AdminCategory>(d)))
      .catch(() => {});
  }, []);

  function openNew() {
    setForm(blank);
    setCover(null);
    setEditing("new");
    setLookupNote("");
    setFoundCover("");
    setMessage("");
    setError("");
  }

  function openEdit(b: AdminBook) {
    setForm({
      title: b.title,
      author: b.author,
      isbn: b.isbn,
      category: b.category ? String(b.category) : "",
      description: b.description ?? "",
      genres: b.genres ?? "",
      series: b.series ?? "",
      asin: b.asin ?? "",
      language: b.language ?? "English",
      publication_date: b.publication_date ?? "",
    });
    setCover(null);
    setEditing(b);
    setLookupNote("");
    setFoundCover("");
    setMessage("");
    setError("");
  }

  function set(field: keyof typeof blank, value: string) {
    setForm((f) => ({ ...f, [field]: value }));
  }

  async function lookUp() {
    const isbn = form.isbn.replace(/[-\s]/g, "");
    if (!/^\d{10}(\d{3})?$/.test(isbn)) {
      setLookupNote("Enter a valid 10 or 13 digit ISBN first.");
      return;
    }
    setLookingUp(true);
    setLookupNote("");
    const info = await lookupIsbn(isbn);
    setLookingUp(false);
    if (!info) {
      setFoundCover("");
      setLookupNote(
        "No details found for this ISBN. Please fill the form in by hand.",
      );
      return;
    }
    const next = { ...form, isbn };
    const filled: string[] = [];
    const take = (
      key: keyof typeof blank,
      value: string,
      canReplace = false,
    ) => {
      if (value && (!next[key] || canReplace || overwrite)) {
        next[key] = value;
        filled.push(key.replace("_", " "));
      }
    };
    take("title", info.title);
    take("author", info.author);
    take("description", info.description);
    take("genres", info.genres);
    take(
      "language",
      info.language,
      next.language === "English" && info.language !== "English",
    );
    take("publication_date", info.publication_date);
    setForm(next);
    setFoundCover(info.cover);
    setLookupNote(
      `Found on ${info.source}. Filled: ${filled.join(", ") || "nothing new (those fields already had values)"}. Please check everything before saving.`,
    );
  }

  async function save(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    const fd = new FormData();
    Object.entries(form).forEach(([k, v]) => fd.append(k, v));
    if (cover) fd.append("cover", cover);
    const isNew = editing === "new";
    const res = await sendForm(
      isNew ? "/manage/books/" : `/manage/books/${(editing as AdminBook).id}/`,
      isNew ? "POST" : "PATCH",
      fd,
    );
    setSaving(false);
    if (!res.ok) {
      setError(await errorText(res, "Could not save the book."));
      return;
    }
    setMessage(isNew ? "Book added to the catalogue." : "Book updated.");
    setEditing(null);
    await load();
    onChanged?.();
  }

  if (editing) {
    const existing = editing !== "new" ? editing : null;
    return (
      <form onSubmit={save} className="card bk-card mb-4">
        <div className="card-header bk-card-header d-flex justify-content-between align-items-center">
          <h5 className="mb-0">
            {existing ? `Edit: ${existing.title}` : "Add a book"}
          </h5>
          <button
            type="button"
            className="btn btn-sm btn-outline-dark"
            onClick={() => setEditing(null)}
          >
            Cancel
          </button>
        </div>
        <div className="card-body">
          {error && <div className="alert alert-danger">{error}</div>}
          <div className="row g-3">
            <div className="col-12">
              <label className="form-label small mb-1">
                ISBN (10 or 13 digits)
              </label>
              <div className="input-group" style={{ maxWidth: 520 }}>
                <input
                  className="form-control"
                  required
                  value={form.isbn}
                  onChange={(e) => {
                    set("isbn", e.target.value);
                    setLookupNote("");
                  }}
                  placeholder="e.g. 9780063452060"
                />
                <button
                  type="button"
                  className="btn btn-bk"
                  disabled={lookingUp}
                  onClick={lookUp}
                >
                  {lookingUp ? "Looking up..." : "Look up details"}
                </button>
              </div>
              <label className="small d-flex align-items-center gap-1 mt-2">
                <input
                  type="checkbox"
                  checked={overwrite}
                  onChange={(e) => setOverwrite(e.target.checked)}
                />
                Replace values that are already filled in
              </label>
              {lookupNote && <div className="small mt-2">{lookupNote}</div>}
              {foundCover && (
                <div className="d-flex align-items-center gap-3 mt-2">
                  <img
                    src={foundCover}
                    alt="Cover found online"
                    style={{ height: 90, borderRadius: 4 }}
                  />
                  <span className="small">
                    A cover was found. To use it, save the image (right-click
                    it) and upload it under "Cover picture" below.
                  </span>
                </div>
              )}
            </div>
            <div className="col-12 col-md-6">
              <label className="form-label small mb-1">Title</label>
              <input
                className="form-control"
                required
                value={form.title}
                onChange={(e) => set("title", e.target.value)}
              />
            </div>
            <div className="col-12 col-md-6">
              <label className="form-label small mb-1">Author</label>
              <input
                className="form-control"
                required
                value={form.author}
                onChange={(e) => set("author", e.target.value)}
              />
            </div>
            <div className="col-12 col-md-6">
              <label className="form-label small mb-1">Category</label>
              <select
                className="form-select"
                value={form.category}
                onChange={(e) => set("category", e.target.value)}
              >
                <option value="">No category</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="col-12 col-md-6">
              <label className="form-label small mb-1">Cover picture</label>
              <input
                type="file"
                accept="image/*"
                className="form-control"
                onChange={(e) => setCover(e.target.files?.[0] ?? null)}
              />
              {existing?.cover && !cover && (
                <div className="small mt-1">A cover is already uploaded.</div>
              )}
            </div>
            <div className="col-12 col-md-6">
              <label className="form-label small mb-1">
                Genres (comma-separated)
              </label>
              <input
                className="form-control"
                value={form.genres}
                onChange={(e) => set("genres", e.target.value)}
              />
            </div>
            <div className="col-12 col-md-6">
              <label className="form-label small mb-1">Series</label>
              <input
                className="form-control"
                value={form.series}
                onChange={(e) => set("series", e.target.value)}
              />
            </div>
            <div className="col-12 col-md-4">
              <label className="form-label small mb-1">ASIN</label>
              <input
                className="form-control"
                maxLength={10}
                value={form.asin}
                onChange={(e) => set("asin", e.target.value)}
              />
            </div>
            <div className="col-12 col-md-4">
              <label className="form-label small mb-1">Edition language</label>
              <input
                className="form-control"
                value={form.language}
                onChange={(e) => set("language", e.target.value)}
              />
            </div>
            <div className="col-12 col-md-4">
              <label className="form-label small mb-1">
                Date of publication
              </label>
              <input
                type="date"
                className="form-control"
                value={form.publication_date}
                onChange={(e) => set("publication_date", e.target.value)}
              />
            </div>
            <div className="col-12">
              <label className="form-label small mb-1">
                About this book (optional)
              </label>
              <textarea
                className="form-control"
                rows={3}
                value={form.description}
                onChange={(e) => set("description", e.target.value)}
              />
            </div>
            <div className="col-12">
              <button type="submit" className="btn btn-bk" disabled={saving}>
                {saving ? "Saving..." : existing ? "Save changes" : "Add book"}
              </button>
            </div>
          </div>
        </div>
      </form>
    );
  }

  return (
    <>
      {error && <div className="alert alert-danger">{error}</div>}
      {message && <div className="alert alert-success">{message}</div>}

      <div className="d-flex flex-wrap gap-2 align-items-center mb-3">
        <input
          className="form-control"
          style={{ maxWidth: 340 }}
          placeholder="Search title, author or ISBN"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          aria-label="Search books"
        />
        <label className="small d-flex align-items-center gap-1">
          <input
            type="checkbox"
            checked={noCategory}
            onChange={(e) => setNoCategory(e.target.checked)}
          />
          Only books without a category
        </label>
        <button className="btn btn-bk ms-auto" onClick={openNew}>
          Add a book
        </button>
      </div>

      {loading && <p>Loading...</p>}
      {!loading && books.length === 0 && (
        <p className="db-empty">No books found.</p>
      )}

      {books.length > 0 && (
        <div className="table-responsive mb-4">
          <table className="table align-middle">
            <thead>
              <tr>
                <th style={{ width: 52 }} />
                <th>Book</th>
                <th>Category</th>
                <th style={{ width: 80 }} />
              </tr>
            </thead>
            <tbody>
              {books.map((b) => (
                <tr key={b.id}>
                  <td>
                    {b.cover ? (
                      <img
                        src={b.cover}
                        alt=""
                        style={{
                          width: 36,
                          height: 54,
                          objectFit: "cover",
                          borderRadius: 3,
                        }}
                      />
                    ) : (
                      <div
                        style={{
                          width: 36,
                          height: 54,
                          background: "#ece4d6",
                          borderRadius: 3,
                        }}
                      />
                    )}
                  </td>
                  <td>
                    <strong>{b.title}</strong>
                    <div className="small text-muted">
                      {b.author} · ISBN {b.isbn}
                    </div>
                  </td>
                  <td>
                    {b.category_name ?? (
                      <span className="text-muted">None</span>
                    )}
                  </td>
                  <td>
                    <button
                      className="btn btn-sm btn-outline-dark"
                      onClick={() => openEdit(b)}
                    >
                      Edit
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="small mb-0">
            Showing the newest 60 matches. Use search to find others.
          </p>
        </div>
      )}
    </>
  );
}
