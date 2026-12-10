import { useCallback, useEffect, useState } from "react";
import { apiFetch } from "./api";
import { asList, errorText } from "./manageApi";
import type { AdminCategory, AdminSuggestion } from "./types";

type Filter = "pending" | "approved" | "rejected" | "";

function SuggestionCard({
  s,
  categories,
  onDone,
  onError,
}: {
  s: AdminSuggestion;
  categories: AdminCategory[];
  onDone: () => void;
  onError: (msg: string) => void;
}) {
  const [isbn, setIsbn] = useState(s.isbn);
  const [category, setCategory] = useState("");
  const [busy, setBusy] = useState(false);
  const pending = s.status === "pending";

  async function act(kind: "approve" | "reject") {
    if (kind === "reject" && !window.confirm("Reject this suggestion?")) return;
    setBusy(true);
    onError("");
    const res = await apiFetch(`/manage/suggestions/${s.id}/${kind}/`, {
      method: "POST",
      body: JSON.stringify(
        kind === "approve" ? { isbn, category: category || null } : {},
      ),
    });
    setBusy(false);
    if (!res.ok) {
      onError(await errorText(res, "Could not update the suggestion."));
      return;
    }
    onDone();
  }

  return (
    <div className="card bk-card mb-3">
      <div className="card-header bk-card-header d-flex justify-content-between align-items-center">
        <span>
          <strong>{s.title}</strong>
          <span className="small"> · {s.author}</span>
        </span>
        <span className="badge bk-price" data-status={s.status}>
          {s.status}
        </span>
      </div>
      <div className="card-body">
        <p className="small mb-2">
          Suggested by <strong>{s.owner}</strong>
          {s.stores.length > 0 && <> ({s.stores.join(", ")})</>} on{" "}
          {new Date(s.created_at).toLocaleDateString()}
        </p>
        {s.note && <p className="small fst-italic">"{s.note}"</p>}

        {pending ? (
          <div className="row g-2 align-items-end">
            <div className="col-12 col-md-4">
              <label className="form-label small mb-1">
                ISBN {!s.isbn && <span className="text-danger">(needed)</span>}
              </label>
              <input
                className="form-control"
                value={isbn}
                onChange={(e) => setIsbn(e.target.value)}
              />
            </div>
            <div className="col-12 col-md-4">
              <label className="form-label small mb-1">Category</label>
              <select
                className="form-select"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                <option value="">No category yet</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="col-12 col-md-4 d-flex gap-2">
              <button
                className="btn btn-bk flex-fill"
                disabled={busy}
                onClick={() => act("approve")}
              >
                Approve
              </button>
              <button
                className="btn btn-outline-dark"
                disabled={busy}
                onClick={() => act("reject")}
              >
                Reject
              </button>
            </div>
          </div>
        ) : (
          <p className="small mb-0">ISBN: {s.isbn || "none"}</p>
        )}
      </div>
    </div>
  );
}

export default function ManageSuggestions({
  onChanged,
}: {
  onChanged?: () => void;
}) {
  const [filter, setFilter] = useState<Filter>("pending");
  const [items, setItems] = useState<AdminSuggestion[]>([]);
  const [categories, setCategories] = useState<AdminCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const res = await apiFetch(
      `/manage/suggestions/${filter ? `?status=${filter}` : ""}`,
    );
    if (res.ok) setItems(asList<AdminSuggestion>(await res.json()));
    else setError("Could not load suggestions.");
    setLoading(false);
  }, [filter]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    apiFetch("/manage/categories/")
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => setCategories(asList<AdminCategory>(d)))
      .catch(() => {});
  }, []);

  const options: [Filter, string][] = [
    ["pending", "Pending"],
    ["approved", "Approved"],
    ["rejected", "Rejected"],
    ["", "All"],
  ];

  return (
    <>
      <div className="db-chips">
        {options.map(([value, label]) => (
          <button
            key={label}
            className={filter === value ? "on" : ""}
            onClick={() => setFilter(value)}
          >
            {label}
          </button>
        ))}
      </div>

      {error && <div className="alert alert-danger">{error}</div>}
      {loading && <p>Loading...</p>}
      {!loading && items.length === 0 && (
        <p className="db-empty">
          {filter === "pending"
            ? "No pending suggestions. You're all caught up."
            : "Nothing here."}
        </p>
      )}

      {items.map((s) => (
        <SuggestionCard
          key={s.id}
          s={s}
          categories={categories}
          onError={setError}
          onDone={async () => {
            await load();
            onChanged?.();
          }}
        />
      ))}
    </>
  );
}
