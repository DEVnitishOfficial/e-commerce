import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useUser } from "@/features/account/user";
import type { Category } from "@/features/catalog/types";
import { api } from "@/lib/api/client";
import { accessToken, sessionApi } from "@/lib/api/session";
import { refreshShop } from "./actions";
import type { ProductChanges } from "./product-form";
import {
  productGroups,
  type ProductCounts,
  type ProductGroup,
  type ShopProduct,
} from "./shop-product";
import { useShopList } from "./use-shop-list";

const shopProducts = "shop-products";
const path = "/api/admin/products";
const productKey = (userId: string | undefined, id: string) => [shopProducts, userId, "one", id];

type ListChoice = { group: ProductGroup; search: string; page: number };

/** All products, newest first, also hidden ones. A search looks through every group. */
export const useShopProducts = ({ group, search, ...rest }: ListChoice) =>
  useShopList<ShopProduct>(shopProducts, path, {
    choice: { group: productGroups[group].group, query: search || undefined },
    ...rest,
  });

export function useProductCounts() {
  const userId = useUser().data?._id;
  return useQuery({
    queryKey: [shopProducts, userId, "counts"],
    queryFn: () => sessionApi<ProductCounts>(`${path}/counts`),
    enabled: userId !== undefined,
  });
}

export function useShopProduct(id: string) {
  const userId = useUser().data?._id;
  return useQuery({
    queryKey: productKey(userId, id),
    queryFn: () => sessionApi<ShopProduct>(`${path}/${encodeURIComponent(id)}`),
    enabled: userId !== undefined,
  });
}

/** The menu of the shop, for choosing a category. */
export const useCategories = () =>
  useQuery({ queryKey: ["categories"], queryFn: () => api<Category[]>("/api/categories") });

/** What the shop can do with a product. */
export type ProductAction =
  | { name: "create"; body: ProductChanges }
  | { name: "edit"; id: string; body: ProductChanges }
  | { name: "hide" | "restore"; id: string };

const send = async (action: ProductAction) => {
  switch (action.name) {
    case "create":
      return sessionApi<ShopProduct>(path, { method: "POST", body: action.body });
    case "edit":
      return sessionApi<ShopProduct>(`${path}/${action.id}`, {
        method: "PATCH",
        body: action.body,
      });
    case "restore":
      return sessionApi<ShopProduct>(`${path}/${action.id}/restore`, { method: "PUT" });
    case "hide":
      await sessionApi(`${path}/${action.id}`, { method: "DELETE" });
      return sessionApi<ShopProduct>(`${path}/${action.id}`);
  }
};

export function useProductAction() {
  const queries = useQueryClient();
  const userId = useUser().data?._id;
  return useMutation({
    mutationFn: async (action: ProductAction) => {
      const product = await send(action);
      // It is saved. When only this fails, the shop shows the change a little later.
      const isInShop = await accessToken()
        .then((token) => refreshShop(token ?? "", product._id))
        .then(() => true)
        .catch(() => false);
      return { product, isInShop };
    },
    onSuccess: ({ product }) => queries.setQueryData(productKey(userId, product._id), product),
    onSettled: () => {
      void queries.invalidateQueries({ queryKey: [shopProducts] });
      void queries.invalidateQueries({ queryKey: ["categories"] });
    },
  });
}
