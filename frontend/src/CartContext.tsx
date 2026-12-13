import { createContext, useContext, useEffect, useState } from "react";
import type { ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "./AuthContext";
import type { CartItem } from "./types";

type CartValue = {
  items: CartItem[];
  add: (item: Omit<CartItem, "quantity">) => void;
  setQuantity: (listingId: number, quantity: number) => void;
  remove: (listingId: number) => void;
  clearStore: (storeId: number) => void;
  count: number;
};

const CartContext = createContext<CartValue | null>(null);

function load(): CartItem[] {
  try {
    return JSON.parse(localStorage.getItem("cart") || "[]");
  } catch {
    return [];
  }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const { user, ready } = useAuth();
  const navigate = useNavigate();

  const [items, setItems] = useState<CartItem[]>(load);

  useEffect(() => {
    localStorage.setItem("cart", JSON.stringify(items));
  }, [items]);

  function add(item: Omit<CartItem, "quantity">) {
    if (!ready) return;

    if (!user) {
      navigate("/login");
      return;
    }

    setItems((prev) => {
      const existing = prev.find((i) => i.listingId === item.listingId);
      if (existing) {
        return prev.map((i) =>
          i.listingId === item.listingId
            ? { ...i, quantity: Math.min(i.quantity + 1, i.stock) }
            : i,
        );
      }
      return [...prev, { ...item, quantity: 1 }];
    });
  }

  function setQuantity(listingId: number, quantity: number) {
    setItems((prev) =>
      prev.map((i) =>
        i.listingId === listingId
          ? { ...i, quantity: Math.max(1, Math.min(quantity, i.stock)) }
          : i,
      ),
    );
  }

  function remove(listingId: number) {
    setItems((prev) => prev.filter((i) => i.listingId !== listingId));
  }

  function clearStore(storeId: number) {
    setItems((prev) => prev.filter((i) => i.storeId !== storeId));
  }

  const count = items.reduce((n, i) => n + i.quantity, 0);

  return (
    <CartContext.Provider
      value={{ items, add, setQuantity, remove, clearStore, count }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used inside CartProvider");
  return ctx;
}
