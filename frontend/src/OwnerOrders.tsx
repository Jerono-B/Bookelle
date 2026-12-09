import { useEffect, useState } from "react";
import { apiFetch } from "./api";
import type { Order } from "./types";
import type { OrderFilter } from "./ownerConfig";

const NEXT: Record<string, { label: string; status: string }[]> = {
  confirmed: [{ label: "Mark ready", status: "ready" }],
  pending: [{ label: "Mark ready", status: "ready" }],
  ready: [{ label: "Mark delivered", status: "delivered" }],
};

export default function OwnerOrders({
  filter = "all",
  onChanged,
}: {
  filter?: OrderFilter;
  onChanged?: () => void;
}) {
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
    onChanged?.();
  }

  const visible = orders.filter((o) =>
    filter === "process"
      ? o.status === "confirmed" || o.status === "pending"
      : filter === "ready"
        ? o.status === "ready"
        : true,
  );

  if (loading) return <p>Loading...</p>;

  return (
    <>
      {error && <div className="alert alert-danger">{error}</div>}
      {visible.length === 0 && (
        <p className="db-empty">
          {orders.length === 0
            ? "No paid orders yet. New orders appear here once a customer pays."
            : "No orders in this view."}
        </p>
      )}

      {visible.map((o) => {
        const actions = NEXT[o.status] || [];
        const closed = o.status === "delivered" || o.status === "cancelled";
        const subtotal = o.items.reduce(
          (n, i) => n + Number(i.unit_price) * i.quantity,
          0,
        );
        const shipping = Number(o.shipping_fee ?? 0);
        return (
          <div key={o.id} className="card bk-card mb-3">
            <div className="card-header bk-card-header d-flex justify-content-between align-items-center">
              <strong>Order #{o.id}</strong>
              <span className="badge bk-price" data-status={o.status}>
                {o.status.replace("_", " ")}
              </span>
            </div>
            <div className="card-body">
              {o.items.map((i) => (
                <div
                  key={i.id}
                  className="d-flex justify-content-between small py-1"
                >
                  <span>
                    {i.quantity} × {i.book_title}
                  </span>
                  <span>KES {i.unit_price}</span>
                </div>
              ))}
              <hr />
              <div className="d-flex justify-content-between small">
                <span>Books</span>
                <span>KES {subtotal.toFixed(2)}</span>
              </div>
              <div className="d-flex justify-content-between small">
                <span>Delivery</span>
                <span>KES {shipping.toFixed(2)}</span>
              </div>
              <div className="d-flex justify-content-between align-items-center mt-2">
                <div>
                  <strong>Total KES {o.total}</strong>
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
