import { useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "./AuthContext";
import OwnerOrders from "./OwnerOrders";
import OwnerListings from "./OwnerListings";


export default function DashboardPage() {
  const { user, ready } = useAuth();
  const [tab, setTab] = useState<"orders" | "listings">("orders");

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

  if (!user.is_store_owner) {
    return (
      <div className="container" style={{ maxWidth: 900 }}>
        <div className="alert alert-warning">
          This page is for store owners only.
        </div>
      </div>
    );
  }

  return (
    <div className="container" style={{ maxWidth: 900 }}>
      <h3 className="mb-3">Store dashboard</h3>

      <ul className="nav nav-pills mb-4">
        <li className="nav-item">
          <button
            className={`nav-link ${tab === "orders" ? "active bk-tab-active" : "text-dark"}`}
            onClick={() => setTab("orders")}
          >
            Orders
          </button>
        </li>
        <li className="nav-item">
          <button
            className={`nav-link ${tab === "listings" ? "active bk-tab-active" : "text-dark"}`}
            onClick={() => setTab("listings")}
          >
            My listings
          </button>
        </li>
      </ul>

      {tab === "orders" && <OwnerOrders />}
      {tab === "listings" && <OwnerListings />}
    </div>
  );
}
