import { useEffect, useState } from "react";
import { apiFetch } from "./api";
import type { Order } from "./types";

const NEXT: Record<string, { label: string; status: string }[]> = {
  confirmed: [{ label: "Mark ready", status: "ready" }],
  pending: [{ label: "Mark ready", status: "ready" }],
  ready: [{ label: "Mark delivered", status: "delivered" }],
};

export default function OwnerOrders() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function load() {
    const res = await apiFetch("/owner/orders/");
    if (!res.ok) {
      setError("Could not load orders.");
    } else {
      setOrders(await res.json());
    }
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, []);

  async function changeStatus(id: number, status: string) {
    setError("");
    const res = await apiFetch(`/owner/orders/${id}/status/`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.detail || "Could not update the order.");
      return;
    }
    await load();
  }

  if (loading) return <p>Loading...</p>;

  return (
    <>
      {error && <div className="alert alert-danger">{error}</div>}
      {orders.length === 0 && <p>No paid orders yet.</p>}

      {orders.map((o) => {
        const actions = NEXT[o.status] || [];
        const closed = o.status === "delivered" || o.status === "cancelled";
        return (
          <div key={o.id} className="card bk-card mb-3">
            <div className="card-header bk-card-header d-flex justify-content-between">
              <strong>Order #{o.id}</strong>
              <span className="badge bk-price">
                {o.status.replace("_", " ")}
              </span>
            </div>
            <div className="card-body">
              {o.items.map((i) => (
                <div
                  key={i.id}
                  className="d-flex justify-content-between small"
                >
                  <span>
                    {i.quantity} × {i.book_title}
                  </span>
                  <span>KES {i.unit_price}</span>
                </div>
              ))}
              <hr />
              <div className="d-flex justify-content-between align-items-center">
                <div>
                  <strong>KES {o.total}</strong>
                  <div className="small">
                    {new Date(o.created_at).toLocaleString()}
                  </div>
                </div>
                {!closed && (
                  <div className="d-flex gap-2">
                    {actions.map((a) => (
                      <button
                        key={a.status}
                        className="btn btn-sm btn-bk"
                        onClick={() => changeStatus(o.id, a.status)}
                      >
                        {a.label}
                      </button>
                    ))}
                    <button
                      className="btn btn-sm btn-outline-dark"
                      onClick={() => {
                        if (
                          window.confirm(
                            "Cancel this order? Stock will be returned.",
                          )
                        ) {
                          changeStatus(o.id, "cancelled");
                        }
                      }}
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })}
    </>
  );
}
