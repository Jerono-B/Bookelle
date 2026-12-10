import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "./AuthContext";
import "./LoginPage.css";

// Put these pictures in frontend/public/images/ (landscape, about 600 x 400 px works well)
const photos = [
  { src: "/images/login-reading.jpg", caption: "Read anywhere" },
  { src: "/images/login-browsing.jpg", caption: "Browse every shelf" },
  { src: "/images/login-shelves.jpg", caption: "Build your beautiful library😊" },
];

// The little shelf of book spines
const spines = [
  { h: 150, w: 26, c: "#b8470f" },
  { h: 118, w: 22, c: "#d9a441" },
  { h: 164, w: 32, c: "#5a3a24" },
  { h: 132, w: 24, c: "#f0e4cf" },
  { h: 156, w: 28, c: "#933609" },
  { h: 124, w: 20, c: "#2f6b6b" },
  { h: 146, w: 30, c: "#d9a441" },
  { h: 170, w: 24, c: "#b8470f" },
  { h: 128, w: 26, c: "#f0e4cf" },
  { h: 152, w: 22, c: "#5a3a24" },
  { h: 138, w: 30, c: "#933609" },
  { h: 160, w: 24, c: "#6d7a3d" },
];

export default function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  // Once the account is loaded, send each kind of user to their own page
  useEffect(() => {
    if (user) {
      navigate(
        user.is_admin ? "/manage" : user.is_store_owner ? "/dashboard" : "/",
        {
          replace: true,
        },
      );
    }
  }, [user, navigate]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    const err = await login(username, password);
    setBusy(false);
    if (err) setError(err);
  }

  return (
    <div className="lg-page">
      {/* ---------- Welcome side ---------- */}
      <section className="lg-welcome">
        <div className="lg-welcome-text">
          <p className="lg-kicker">Welcome to</p>
          <h1>Bookelle</h1>
          <p className="lg-lead">
            Every Kenyan bookstore, one search. Find the book you want, compare
            prices and order from stores near you.
          </p>
        </div>

        <div className="lg-shelf" aria-hidden>
          <div className="lg-books">
            {spines.map((s, i) => (
              <span
                key={i}
                style={{ height: s.h, width: s.w, background: s.c }}
              />
            ))}
          </div>
          <div className="lg-board" />
        </div>

        <div className="lg-photos">
          {photos.map((p) => (
            <figure
              key={p.src}
              style={{
                backgroundImage: `url(${p.src}), linear-gradient(135deg, #5a3a24, #b8470f)`,
              }}
            >
              <figcaption>{p.caption}</figcaption>
            </figure>
          ))}
        </div>
      </section>

      {/* ---------- Sign-in side ---------- */}
      <section className="lg-form-side">
        <div className="lg-card">
          <h2>Welcome back</h2>
          <p className="lg-sub">Sign in to your Bookelle account.</p>

          {error && (
            <div className="lg-error" role="alert">
              {error}
            </div>
          )}

          <form onSubmit={onSubmit}>
            <label htmlFor="lg-username">Username</label>
            <input
              id="lg-username"
              autoComplete="username"
              placeholder="Your username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
            />

            <label htmlFor="lg-password">Password</label>
            <div className="lg-password">
              <input
                id="lg-password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                placeholder="Your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? "Hide" : "Show"}
              </button>
            </div>

            <button className="lg-submit" type="submit" disabled={busy}>
              {busy ? "Signing in..." : "Sign in"}
            </button>
          </form>

          <div className="lg-divider">
            <span>New to Bookelle?</span>
          </div>

          <p className="lg-register-text">
            Create a free account to order books from bookstores across Kenya.
          </p>
          <Link to="/register" className="lg-register">
            Create an account
          </Link>
        </div>
      </section>
    </div>
  );
}
