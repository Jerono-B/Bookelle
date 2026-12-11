export type StoreListing = {
  id: number;
  store_id: number;
  store_name: string;
  town: string;
  price: string;
  stock: number;
};

export type BookResult = {
  id: number;
  isbn: string;
  title: string;
  author: string;
  cover: string | null;
  category: string | null;
  description?: string;
  genres?: string;
  series?: string;
  asin?: string;
  language?: string;
  publication_date?: string | null;
  stores: StoreListing[];
};
export type Suggestion = {
  id: number;
  title: string;
  author: string;
};
export type User = {
  id: number;
  username: string;
  email: string;
  is_store_owner: boolean;
  is_admin: boolean;
  stores: { id: number; name: string; town: string }[];
  last_name?: string;
};
export type CartItem = {
  listingId: number;
  storeId: number;
  storeName: string;
  town: string;
  title: string;
  price: string;
  quantity: number;
  stock: number;
};

export type OrderItem = {
  id: number;
  listing: number;
  book_title: string;
  quantity: number;
  unit_price: string;
};

export type Order = {
  id: number;
  store: number;
  store_name: string;
  status: string;
  payment_method: string;
  payment_status: string;
  mpesa_receipt: string;
  payment_note: string;
  mpesa_phone: string;
  total: string;
  created_at: string;
  items: OrderItem[];
  shipping_fee?: string;
};
export type OwnerOrder = Order;
export type CatalogBook = {
  id: number;
  isbn: string;
  title: string;
  author: string;
};

export type OwnerListing = {
  id: number;
  store: number;
  store_name: string;
  book: number;
  book_title: string;
  price: string;
  stock: number;
};

export type BookSuggestionItem = {
  id: number;
  title: string;
  author: string;
  isbn: string;
  note: string;
  status: string;
  created_at: string;
};

export type ManageSummary = {
  pending_suggestions: number;
  books: number;
  uncategorised_books: number;
  categories: number;
  stores: number;
};

export type AdminCategory = {
  id: number;
  name: string;
  slug: string;
  book_count: number;
};

export type AdminSuggestion = {
  id: number;
  title: string;
  author: string;
  isbn: string;
  note: string;
  status: string;
  owner: string;
  stores: string[];
  created_at: string;
};

export type AdminBook = {
  id: number;
  isbn: string;
  title: string;
  author: string;
  cover: string | null;
  description: string;
  genres: string;
  series: string;
  asin: string;
  language: string;
  publication_date: string | null;
  category: number | null;
  category_name: string | null;
};
