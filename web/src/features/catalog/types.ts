export type ProductSize = { name: string; quantity: number };

export type Product = {
  _id: string;
  title: string;
  description: string;
  brand: string;
  color: string;
  imageUrl: string;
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
