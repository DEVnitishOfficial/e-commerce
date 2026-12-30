export type ProductSize = { name: string; quantity: number };

export type Product = {
  _id: string;
  title: string;
  description: string;
  brand: string;
  color: string;
  imageUrl: string;
  /** More photos, shown after imageUrl. */
  images: string[];
  price: number;
  discountedPrice: number;
  discountPercent: number;
  sizes: ProductSize[];
  quantity: number;
  category: { _id: string; path: string; name: string };
  averageRating: number;
  ratingCount: number;
  createdAt: string;
};

export type ProductPage = {
  content: Product[];
  currentPage: number;
  totalPages: number;
  totalItems: number;
};

export type Category = { _id: string; name: string; path: string; children: Category[] };

/** What can still be chosen in each filter, and how many products each choice shows. */
export type FilterValues = {
  categories: { path: string; count: number }[];
  colors: { name: string; count: number }[];
  sizes: { name: string; count: number }[];
  price: { min: number; max: number } | null;
  maxDiscount: number;
};

/** From this number down, customers see how many are left. */
export const LOW_STOCK = 6;

export const sizeLabel = (name: string) => (name === "ONE SIZE" ? "One size" : name);
