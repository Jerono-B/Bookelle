import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { apiFetch } from "./api";
import type { Order } from "./types";

export default function OrderPage() {
  const { id } = useParams();
  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState("");

  async function load() {
    const res = await apiFetch("/orders/mine/");
    if (!res.ok) {
      setError("Please log in to see your order.");
      return;
    }
    const all: Order[] = await res.json();
    const found = all.find((o) => String(o.id) === id);
    if (found) setOrder(found);
    else setError("Order not found.");
  }

  useEffect(() => {
    load();
  }, [id]);

  async function pay() {
    setError("");
    const res = await apiFetch(`/orders/${id}/fake-pay/`, { method: "POST" });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.detail || "Payment failed.");
      return;
    }
    await load();
  }

  if (error && !order) {
    return (
      <div className="container" style={{ maxWidth: 760 }}>
        <div className="alert alert-danger">{error}</div>
      </div>
    );
  }
  if (!order) return <div className="container">Loading...</div>;

  const subtotal = order.items.reduce(
    (n, i) => n + Number(i.unit_price) * i.quantity,
    0,
  );
  const shipping = Number(order.shipping_fee ?? 0);

  return (
    <div className="container" style={{ maxWidth: 760 }}>
      <h3>Order #{order.id}</h3>
      {error && <div className="alert alert-danger">{error}</div>}
      <div className="card bk-card mb-3">
        <div className="card-header bk-card-header">
          <strong>{order.store_name}</strong>
          <span className="badge bk-price ms-2">
            {order.status.replace("_", " ")}
          </span>
        </div>
        <div className="card-body">
          {order.items.map((i) => (
            <div key={i.id} className="d-flex justify-content-between py-1">
              <span>
                {i.quantity} * {i.book_title}
              </span>
              <span>KES {i.unit_price}</span>
            </div>
          ))}
          <hr />
          <div className="d-flex justify-content-between">
            <span>Books</span>
            <span>KES {subtotal.toFixed(2)}</span>
          </div>
          <div className="d-flex justify-content-between">
            <span>Delivery</span>
            <span>KES {shipping.toFixed(2)}</span>
          </div>
          <hr className="my-2" />
          <div className="d-flex justify-content-between align-items-center">
            <strong>Total: KES {order.total}</strong>
            {order.payment_status === "unpaid" &&
            order.status === "awaiting_payment" ? (
              <button className="btn btn-bk" onClick={pay}>
                Pay now (test)
              </button>
            ) : (
              <span className="fw-semibold">
                Payment: {order.payment_status}
              </span>
            )}
          </div>
        </div>
      </div>
      <Link to="/search">Continue shopping</Link>
    </div>
  );
}
