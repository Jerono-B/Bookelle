import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { apiFetch } from "./api";
import { asList, errorText } from "./manageApi";
import type { AdminCategory } from "./types";

export default function ManageCategories({
  onChanged,
}: {
  onChanged?: () => void;
}) {
  const [items, setItems] = useState<AdminCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [name, setName] = useState("");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editName, setEditName] = useState("");

  async function load() {
    const res = await apiFetch("/manage/categories/");
    if (res.ok) setItems(asList<AdminCategory>(await res.json()));
    else setError("Could not load categories.");
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, []);

  async function add(e: FormEvent) {
    e.preventDefault();
    setError("");
    const res = await apiFetch("/manage/categories/", {
      method: "POST",
      body: JSON.stringify({ name }),
    });
    if (!res.ok) {
      setError(await errorText(res, "Could not add the category."));
      return;
    }
    setName("");
    await load();
    onChanged?.();
  }

  async function rename(id: number) {
    setError("");
    const res = await apiFetch(`/manage/categories/${id}/`, {
      method: "PATCH",
      body: JSON.stringify({ name: editName }),
    });
    if (!res.ok) {
      setError(await errorText(res, "Could not rename the category."));
      return;
    }
    setEditingId(null);
    await load();
  }

  return (
    <>
      {error && <div className="alert alert-danger">{error}</div>}

      <form
        onSubmit={add}
        className="d-flex gap-2 mb-4"
        style={{ maxWidth: 480 }}
      >
        <input
          className="form-control"
          placeholder="New category name, e.g. Poetry"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <button className="btn btn-bk" type="submit">
          Add
        </button>
      </form>

      {loading && <p>Loading...</p>}
      {!loading && items.length === 0 && (
        <p className="db-empty">No categories yet.</p>
      )}

      {items.length > 0 && (
        <div className="table-responsive mb-4">
          <table className="table align-middle">
            <thead>
              <tr>
                <th>Name</th>
                <th>Books</th>
                <th style={{ width: 170 }} />
              </tr>
            </thead>
            <tbody>
              {items.map((c) => (
                <tr key={c.id}>
                  <td>
                    {editingId === c.id ? (
                      <input
                        className="form-control form-control-sm"
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        aria-label="Category name"
                      />
                    ) : (
                      <strong>{c.name}</strong>
                    )}
                  </td>
                  <td>{c.book_count}</td>
                  <td>
                    {editingId === c.id ? (
                      <div className="d-flex gap-2">
                        <button
                          className="btn btn-sm btn-bk"
                          onClick={() => rename(c.id)}
                        >
                          Save
                        </button>
                        <button
                          className="btn btn-sm btn-outline-dark"
                          onClick={() => setEditingId(null)}
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        className="btn btn-sm btn-outline-dark"
                        onClick={() => {
                          setEditingId(c.id);
                          setEditName(c.name);
                        }}
                      >
                        Rename
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="small mb-0">
            Renaming keeps the same web address, so existing links keep working.
          </p>
        </div>
      )}
    </>
  );
}
