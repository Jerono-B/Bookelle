import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "./AuthContext";
import { useCart } from "./CartContext";

export default function Navbar() {
  const { user, logout } = useAuth();
  const { count } = useCart();
  const navigate = useNavigate();
  const isAdmin = !!user?.is_admin;
  const isOwner = !!user?.is_store_owner && !isAdmin;

  function signOut() {
    logout();
    navigate("/");
  }

  return (
    <nav className="navbar bk-navbar mb-4">
      <div className="container">
        <Link
          to={isAdmin ? "/manage" : isOwner ? "/dashboard" : "/"}
          className="navbar-brand mb-0 h1"
        >
          Bookelle
        </Link>
        <div className="d-flex align-items-center flex-wrap justify-content-end gap-2">
          {isAdmin ? (
            <>
              <Link to="/manage" className="btn btn-sm bk-nav-btn">
                Admin
              </Link>
              <span className="bk-nav-user">{user?.username}</span>
              <button className="btn btn-sm bk-nav-btn" onClick={signOut}>
                Logout
              </button>
            </>
          ) : isOwner ? (
            <>
              <Link to="/dashboard" className="btn btn-sm bk-nav-btn">
                Dashboard
              </Link>
              <span className="bk-nav-user">{user?.username}</span>
              <button className="btn btn-sm bk-nav-btn" onClick={signOut}>
                Logout
              </button>
            </>
          ) : (
            <>
              <Link to="/search" className="btn btn-sm bk-nav-btn">
                Browse
              </Link>
              <Link to="/cart" className="btn btn-sm bk-nav-btn">
                Cart ({count})
              </Link>
              <Link to="/orders" className="btn btn-sm bk-nav-btn">
                My orders
              </Link>
              {user ? (
                <>
                  <span className="bk-nav-user">{user.username}</span>
                  <button className="btn btn-sm bk-nav-btn" onClick={signOut}>
                    Logout
                  </button>
                </>
              ) : (
                <>
                  <Link to="/login" className="btn btn-sm bk-nav-btn">
                    Login
                  </Link>
                  <Link to="/register" className="btn btn-sm bk-nav-cta">
                    Register
                  </Link>
                </>
              )}
            </>
          )}
        </div>
      </div>
    </nav>
  );
}
