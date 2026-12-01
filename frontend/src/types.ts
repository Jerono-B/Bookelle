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
};
