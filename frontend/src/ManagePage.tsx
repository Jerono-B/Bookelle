import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiFetch } from "./api";
import { useAuth } from "./AuthContext";
import ManageSuggestions from "./ManageSuggestions";
import ManageBooks from "./ManageBooks";
import ManageCategories from "./ManageCategories";
import type { ManageSummary } from "./types";
import "./Dashboard.css";

type Tab = "suggestions" | "books" | "categories";

export default function ManagePage() {
  const { user, ready } = useAuth();
  const [tab, setTab] = useState<Tab>("suggestions");
  const [onlyUncategorised, setOnlyUncategorised] = useState(false);
  const [summary, setSummary] = useState<ManageSummary | null>(null);

  const isAdmin = !!user?.is_admin;

  const refresh = useCallback(async () => {
    const res = await apiFetch("/manage/summary/");
    if (res.ok) setSummary(await res.json());
  }, []);

  useEffect(() => {
    if (isAdmin) refresh().catch(() => {});
  }, [isAdmin, refresh]);

  if (!ready) return <div className="container">Loading...</div>;

  if (!user) {
    return (
      <div className="container" style={{ maxWidth: 900 }}>
        <p>
          Please <Link to="/login">log in</Link>.
        </p>
      </div>
    );
  }

  if (!user.is_admin) {
    return (
      <div className="container" style={{ maxWidth: 900 }}>
        <div className="alert alert-warning">
          This page is for the Bookelle admin only.
        </div>
      </div>
    );
  }

  function open(next: Tab, uncategorised = false) {
    setTab(next);
    setOnlyUncategorised(uncategorised);
  }

  const pending = summary?.pending_suggestions ?? 0;
  const uncategorised = summary?.uncategorised_books ?? 0;

  return (
    <div className="db-page">
      <aside className="db-side">
        <div className="db-brand">
          <span>Admin</span>
          <strong>Bookelle</strong>
          <small>Catalogue manager</small>
        </div>
        <nav aria-label="Admin sections">
          <button
            className={tab === "suggestions" ? "on" : ""}
            onClick={() => open("suggestions")}
          >
            Suggestions
            {pending > 0 && <span className="db-dot">{pending}</span>}
          </button>
          <button
            className={tab === "books" ? "on" : ""}
            onClick={() => open("books")}
          >
            Books
          </button>
          <button
            className={tab === "categories" ? "on" : ""}
            onClick={() => open("categories")}
          >
            Categories
          </button>
        </nav>
      </aside>

      <main className="db-main">
        <h1>
          {
            {
              suggestions: "Suggestions",
              books: "Books",
              categories: "Categories",
            }[tab]
          }
        </h1>

        <section className="db-stats" aria-label="Summary">
          <button
            type="button"
            className={`db-stat${pending > 0 ? " db-alert" : ""}${tab === "suggestions" ? " on" : ""}`}
            onClick={() => open("suggestions")}
          >
            <span>Pending suggestions</span>
            <strong>{pending}</strong>
            <em>Review</em>
          </button>
          <button
            type="button"
            className={`db-stat${tab === "books" && !onlyUncategorised ? " on" : ""}`}
            onClick={() => open("books")}
          >
            <span>Books in catalogue</span>
            <strong>{summary?.books ?? 0}</strong>
            <em>View books</em>
          </button>
          <button
            type="button"
            className={`db-stat${uncategorised > 0 ? " db-warn" : ""}${tab === "books" && onlyUncategorised ? " on" : ""}`}
            onClick={() => open("books", true)}
          >
            <span>Without a category</span>
            <strong>{uncategorised}</strong>
            <em>Fix these</em>
          </button>
          <button
            type="button"
            className={`db-stat${tab === "categories" ? " on" : ""}`}
            onClick={() => open("categories")}
          >
            <span>Categories</span>
            <strong>{summary?.categories ?? 0}</strong>
            <em>Manage</em>
          </button>
        </section>

        {tab === "suggestions" && <ManageSuggestions onChanged={refresh} />}
        {tab === "books" && (
          <ManageBooks
            key={String(onlyUncategorised)}
            onlyUncategorised={onlyUncategorised}
            onChanged={refresh}
          />
        )}
        {tab === "categories" && <ManageCategories onChanged={refresh} />}
      </main>
    </div>
  );
}
