import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { API, apiFetch } from "./api";
import { useAuth } from "./AuthContext";
import { useCart } from "./CartContext";
import type { Order } from "./types";

export default function CartPage() {
  const { items, setQuantity, remove, clearStore } = useCart();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState("");
  const [placing, setPlacing] = useState<number | null>(null);
  const [fee, setFee] = useState<number | null>(null);

  // The server decides the delivery fee; the cart only displays it
  useEffect(() => {
    fetch(`${API}/shipping/`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data && data.fee !== undefined) setFee(Number(data.fee));
      })
      .catch(() => {});
  }, []);

  // Group items by store: one order per store
  const stores = new Map<number, typeof items>();
  items.forEach((i) => {
    stores.set(i.storeId, [...(stores.get(i.storeId) || []), i]);
  });

  async function placeOrder(storeId: number) {
    if (!user) {
      navigate("/login");
      return;
    }
    setError("");
    setPlacing(storeId);
    const storeItems = stores.get(storeId) || [];
    const res = await apiFetch("/orders/", {
      method: "POST",
      body: JSON.stringify({
        store: storeId,
        items: storeItems.map((i) => ({
          listing: i.listingId,
          quantity: i.quantity,
        })),
      }),
    });
    setPlacing(null);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(
        data.detail ||
          `Could not place the order (server error ${res.status}).`,
      );
      return;
    }
    const order: Order = await res.json();
    clearStore(storeId);
    navigate(`/orders/${order.id}`);
  }

  if (items.length === 0) {
    return (
      <div className="container" style={{ maxWidth: 760 }}>
        <h3>Your cart</h3>
        <p>
          Your cart is empty. <Link to="/search">Find a book</Link>
        </p>
      </div>
    );
  }

  return (
    <div className="container" style={{ maxWidth: 760 }}>
      <h3 className="mb-3">Your cart</h3>
      {error && <div className="alert alert-danger">{error}</div>}

      {[...stores.entries()].map(([storeId, storeItems]) => {
        const subtotal = storeItems.reduce(
          (n, i) => n + Number(i.price) * i.quantity,
          0,
        );
        const grandTotal = subtotal + (fee ?? 0);
        return (
          <div key={storeId} className="card bk-card mb-3">
            <div className="card-header bk-card-header">
              <strong>{storeItems[0].storeName}</strong>
              <small> · {storeItems[0].town}</small>
            </div>
            <div className="card-body">
              {storeItems.map((i) => (
                <div
                  key={i.listingId}
                  className="d-flex justify-content-between align-items-center py-2 border-bottom"
                >
                  <div>
                    <div>{i.title}</div>
                    <small>KES {i.price} each</small>
                  </div>
                  <div className="d-flex align-items-center gap-2">
                    <input
                      type="number"
                      min={1}
                      max={i.stock}
                      value={i.quantity}
                      onChange={(e) =>
                        setQuantity(i.listingId, Number(e.target.value))
                      }
                      className="form-control form-control-sm"
                      style={{ width: 70 }}
                    />
                    <button
                      className="btn btn-sm btn-outline-dark"
                      onClick={() => remove(i.listingId)}
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ))}

              <div className="mt-3">
                <div className="d-flex justify-content-between">
                  <span>Books</span>
                  <span>KES {subtotal.toFixed(2)}</span>
                </div>
                <div className="d-flex justify-content-between">
                  <span>Delivery</span>
                  <span>{fee === null ? "..." : `KES ${fee.toFixed(2)}`}</span>
                </div>
                <hr className="my-2" />
                <div className="d-flex justify-content-between align-items-center">
                  <strong>Total: KES {grandTotal.toFixed(2)}</strong>
                  <button
                    className="btn btn-bk"
                    disabled={placing === storeId || fee === null}
                    onClick={() => placeOrder(storeId)}
                  >
                    {placing === storeId ? "Placing..." : "Place order"}
                  </button>
                </div>
                <small className="text-muted d-block mt-2">
                  Delivery is charged once for each store you order from.
                </small>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
