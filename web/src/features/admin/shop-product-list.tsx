"use client";

import { ChevronRight, Plus } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Message } from "@/components/ui/message";
import { ItemPhoto } from "@/features/bag/item-photo";
import type { ShopProduct } from "@/lib/api/types";
import { formatPrice } from "@/lib/format";
import { routes } from "@/lib/routes";
import { sizeLabel } from "@/lib/stock";
import { wholeNumber } from "@/lib/whole-number";
import { AdminResults, AdminSearch, GroupLinks } from "./admin-list";
import {
  isProductGroup,
  lowSizes,
  productBadge,
  productGroups,
  type ProductGroup,
} from "./shop-product";
import { useProductCounts, useShopProducts } from "./use-shop-products";

const groups = Object.keys(productGroups).filter(isProductGroup);

/** Every product of the shop. The group, the search and the page are kept in the address. */
export function ShopProductList() {
  const params = useSearchParams();
  const search = params.get("search")?.trim().slice(0, 100) ?? "";
  const show = params.get("show");
  const group = !search && isProductGroup(show) ? show : "all";
  const page = wholeNumber(params.get("page"), 1, 100_000) ?? 1;
  const { data: counts } = useProductCounts();

  return (
    <div className="panel">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="type-h2">Products</h1>
        <Button asChild>
          <Link href={routes.adminNewProduct}>
            <Plus aria-hidden />
            Add product
          </Link>
        </Button>
      </div>
      <div className="mt-4">
        <AdminSearch
          name="Products"
          label="Name, brand, colour or category"
          search={search}
          href={(text) => routes.adminProducts({ search: text })}
        />
      </div>
      <GroupLinks
        label="Which products to show"
        current={search ? undefined : group}
        groups={groups.map((name) => {
          const { label, group } = productGroups[name];
          return {
            name,
            label,
            count: group && counts?.[group],
            href: routes.adminProducts({ show: name }),
          };
        })}
      />
      {search.length === 1 ? (
        <Message title="This is too short to search for" action={<ShowAll />}>
          Enter at least 2 letters.
        </Message>
      ) : (
        <Results group={group} search={search} page={page} />
      )}
    </div>
  );
}

const ShowAll = () => (
  <Button asChild variant="secondary">
    <Link href={routes.adminProducts()}>Show all products</Link>
  </Button>
);

type ResultsProps = { group: ProductGroup; search: string; page: number };

const Results = ({ group, search, page }: ResultsProps) => (
  <AdminResults
    list={useShopProducts({ group, search, page })}
    things="products"
    page={page}
    href={(next) => routes.adminProducts({ show: group, search, page: next })}
    nothing={search ? `No product found for ${search}` : "No products here"}
    showAll={(search || group !== "all") && <ShowAll />}
    row={(product) => <ProductRow key={product._id} product={product} />}
  />
);

function ProductRow({ product }: { product: ShopProduct }) {
  const { label, tone } = productBadge(product);
  const low = lowSizes(product.sizes);
  return (
    <li className="relative flex items-center gap-3 px-2 py-3 transition-colors hover:bg-mist sm:gap-4">
      <ItemPhoto src={product.imageUrl} className="w-12" />
      <div className="grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1 lg:grid-cols-[minmax(0,2fr)_8rem_minmax(0,1.2fr)_6.5rem] lg:items-center lg:gap-x-6">
        <div className="min-w-0 max-lg:col-span-2">
          {/* The link covers the whole row. */}
          <Link
            href={routes.adminProduct(product._id)}
            className="line-clamp-2 font-semibold wrap-anywhere after:absolute after:inset-0"
          >
            {product.title}
          </Link>
          <p className="truncate type-small text-ink-soft">
            {product.brand}, {product.category.name}
          </p>
        </div>
        <div className="flex flex-wrap items-baseline gap-x-2 tabular-nums lg:block">
          <p className="font-medium">{formatPrice(product.discountedPrice)}</p>
          {product.discountPercent > 0 && (
            <p className="type-small text-ink-soft">{product.discountPercent}% off</p>
          )}
        </div>
        <div className="min-w-0 max-lg:order-last max-lg:col-span-2">
          <p className="type-small lg:font-medium">{product.quantity} in stock</p>
          {product.quantity > 0 && low.length > 0 && (
            <p className="truncate type-small text-ink-soft">
              {low.map(({ name, quantity }) => `${sizeLabel(name)}: ${quantity}`).join(", ")}
            </p>
          )}
        </div>
        <div className="max-lg:text-right">
          <Badge tone={tone}>{label}</Badge>
        </div>
      </div>
      <ChevronRight aria-hidden className="size-5 shrink-0 text-ink-soft" />
    </li>
  );
}
