import type { MetadataRoute } from "next";
import { getCategories, getProducts } from "@/features/catalog/api";
import type { Category } from "@/features/catalog/types";
import { routes } from "@/lib/routes";
import { site } from "@/lib/site";

const PAGE_SIZE = 100;
// A sitemap can hold 50,000 addresses.
const MAX_PAGES = 400;

const withChildren = (category: Category): Category[] => [
  category,
  ...category.children.flatMap(withChildren),
];

/** Every page a search engine should know: the home page, the categories and the products. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [categories, first] = await Promise.all([getCategories(), getProducts({}, PAGE_SIZE)]);
  const products = [...first.content];
  for (let page = 2; page <= Math.min(first.totalPages, MAX_PAGES); page++) {
    products.push(...(await getProducts({ page }, PAGE_SIZE)).content);
  }

  const paths = [
    routes.home,
    routes.products(),
    ...categories.flatMap(withChildren).map(({ path }) => routes.products({ category: path })),
    ...products.map(({ _id }) => routes.product(_id)),
  ];
  // Next.js does not escape "&", but no address here has more than one choice.
  return paths.map((path) => ({ url: new URL(path, site.url).href }));
}
