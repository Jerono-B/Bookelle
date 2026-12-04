import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiFetch } from "./api";
import { useAuth } from "./AuthContext";
import type { Order } from "./types";

export default function MyOrdersPage() {
  const { user, ready } = useAuth();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!ready || !user) return;
    apiFetch("/orders/mine/")
      .then(async (res) => {
        if (!res.ok) throw new Error();
        setOrders(await res.json());
      })
      .catch(() => setError("Could not load your orders."))
      .finally(() => setLoading(false));
  }, [ready, user]);

  if (!ready) return <div className="container">Loading...</div>;

  if (!user) {
    return (
      <div className="container" style={{ maxWidth: 760 }}>
        <p>
          Please <Link to="/login">log in</Link> to see your orders.
        </p>
      </div>
    );
  }

  return (
    <div className="container" style={{ maxWidth: 760 }}>
      <h3 className="mb-3">My orders</h3>
      {error && <div className="alert alert-danger">{error}</div>}
      {loading && <p>Loading...</p>}
      {!loading && orders.length === 0 && (
        <p>
          You have no orders yet. <Link to="/">Find a book</Link>
        </p>
      )}

      {orders.map((o) => (
        <Link
          key={o.id}
          to={`/orders/${o.id}`}
          className="text-decoration-none text-dark"
        >
          <div className="card bk-card mb-3">
            <div className="card-header bk-card-header d-flex justify-content-between">
              <strong>
                Order #{o.id} · {o.store_name}
              </strong>
              <span className="badge bk-price">
                {o.status.replace("_", " ")}
              </span>
            </div>
            <div className="card-body py-2">
              {o.items.map((i) => (
                <div key={i.id} className="small">
                  {i.quantity} × {i.book_title}
                </div>
              ))}
              <div className="d-flex justify-content-between mt-2">
                <span className="small">
                  {new Date(o.created_at).toLocaleDateString()} ·{" "}
                  {o.payment_status}
                </span>
                <strong>KES {o.total}</strong>
              </div>
            </div>
          </div>
        </Link>
      ))}
    </div>
  );
}
