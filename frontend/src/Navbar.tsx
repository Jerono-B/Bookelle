import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "./AuthContext";
import { useCart } from "./CartContext";

export default function Navbar() {
  const { user, logout } = useAuth();
  const { count } = useCart();
  const navigate = useNavigate();

  return (
    <nav className="navbar bk-navbar mb-4">
      <div className="container">
        <Link to="/" className="navbar-brand mb-0 h1">
          Bookelle
        </Link>
        <div className="d-flex align-items-center gap-2">
          <Link to="/cart" className="btn btn-sm btn-light">
            Cart ({count})
          </Link>
          {user?.is_store_owner && (
            <Link to="/dashboard" className="btn btn-sm btn-light">
              Dashboard
            </Link>
          )}
          <Link to="/orders" className="btn btn-sm btn-light">
            My orders
          </Link>
          {user ? (
            <>
              <span className="fw-semibold">{user.username}</span>
              <button
                className="btn btn-sm btn-light"
                onClick={() => {
                  logout();
                  navigate("/");
                }}
              >
                Logout
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="btn btn-sm btn-light">
                Login
              </Link>
              <Link to="/register" className="btn btn-sm btn-bk">
                Register
              </Link>
            </>
          )}
        </div>
      </div>
    </nav>
  );
}
