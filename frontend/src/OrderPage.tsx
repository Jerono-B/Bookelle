import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import { apiFetch } from "./api";
import type { Order } from "./types";

export default function OrderPage() {
  const { id } = useParams();
  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState("");
  const [phone, setPhone] = useState("");
  const [paying, setPaying] = useState(false);
  const [waited, setWaited] = useState(0); // seconds spent waiting for the customer to enter their PIN

  async function load() {
    const res = await apiFetch(`/orders/${id}/`);
    if (res.status === 404) {
      setError("Order not found.");
      return;
    }
    if (!res.ok) {
      setError("Please log in to see your order.");
      return;
    }
    setOrder(await res.json());
  }

  useEffect(() => {
    load();
  }, [id]);

  // While we wait for the customer to enter their PIN, check every 3 seconds
  const waiting = order?.payment_status === "pending";
  useEffect(() => {
    if (!waiting) {
      setWaited(0);
      return;
    }
    const timer = setInterval(() => {
      setWaited((s) => s + 3);
      load();
    }, 3000);
    return () => clearInterval(timer);
  }, [waiting, id]);

  async function payWithMpesa(e: FormEvent) {
    e.preventDefault();
    setError("");
    setPaying(true);
    const res = await apiFetch(`/orders/${id}/mpesa-pay/`, {
      method: "POST",
      body: JSON.stringify({ phone }),
    });
    setPaying(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(
        data.detail ||
          `Could not start the payment (server error ${res.status}).`,
      );
      return;
    }
    setOrder(await res.json());
    setWaited(0);
  }

  // Development only: marks the order paid without M-Pesa (the server also refuses this when DEBUG is off)
  async function testPay() {
    setError("");
    const res = await apiFetch(`/orders/${id}/fake-pay/`, { method: "POST" });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.detail || "Test payment failed.");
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
  const paid = order.payment_status === "paid";
  const failed = order.payment_status === "failed";
  const canPay = order.status === "awaiting_payment" && !paid;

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
          <div className="d-flex justify-content-between">
            <strong>Total: KES {order.total}</strong>
          </div>
        </div>
      </div>

      {/* ---------- Payment ---------- */}
      {paid && (
        <div className="alert alert-success">
          <strong>Payment received. Thank you!</strong>
          {order.mpesa_receipt && (
            <div className="small">M-Pesa receipt: {order.mpesa_receipt}</div>
          )}
          <div className="small">
            The store will prepare your order and update its status.
          </div>
        </div>
      )}

      {waiting && (
        <div className="card bk-card mb-3">
          <div className="card-body">
            <div className="d-flex align-items-center gap-2 mb-1">
              <span
                className="spinner-border spinner-border-sm"
                role="status"
                aria-hidden
              />
              <strong>Check your phone</strong>
            </div>
            <p className="mb-2">
              We sent an M-Pesa prompt to <strong>+{order.mpesa_phone}</strong>.
              Enter your M-Pesa PIN to pay KES {order.total}. This page updates
              by itself once you've paid.
            </p>
            {waited >= 90 && (
              <p className="small mb-0">
                No prompt?{" "}
                <button
                  type="button"
                  className="btn btn-link btn-sm p-0 align-baseline"
                  onClick={() =>
                    setOrder({ ...order, payment_status: "unpaid" })
                  }
                >
                  Try again
                </button>
              </p>
            )}
          </div>
        </div>
      )}

      {canPay && !waiting && (
        <form onSubmit={payWithMpesa} className="card bk-card mb-3">
          <div className="card-header bk-card-header">
            <strong>Pay with M-Pesa</strong>
          </div>
          <div className="card-body">
            {failed && (
              <div className="alert alert-warning">
                The payment didn't go through
                {order.payment_note ? `: ${order.payment_note}` : "."} You can
                try again.
              </div>
            )}
            <label className="form-label small mb-1" htmlFor="mpesa-phone">
              Safaricom number to pay from
            </label>
            <div className="input-group" style={{ maxWidth: 420 }}>
              <input
                id="mpesa-phone"
                className="form-control"
                type="tel"
                inputMode="tel"
                placeholder="0712345678"
                autoComplete="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
              <button className="btn btn-bk" type="submit" disabled={paying}>
                {paying ? "Sending..." : `Pay KES ${order.total}`}
              </button>
            </div>
            <div className="small mt-2">
              You'll get a prompt on your phone to enter your M-Pesa PIN.
            </div>
          </div>
        </form>
      )}

      {import.meta.env.DEV && canPay && (
        <p className="small">
          Development only:{" "}
          <button
            type="button"
            className="btn btn-link btn-sm p-0 align-baseline"
            onClick={testPay}
          >
            mark as paid without M-Pesa
          </button>
        </p>
      )}

      <Link to="/search">Continue shopping</Link>
    </div>
  );
}
