import Link from "next/link";
import { SmartImage } from "@/components/ui/smart-image";
import { categoryTiles } from "./content";

export function CategoryTiles() {
  return (
    <nav aria-label="Popular categories" className="border-b border-line bg-white">
      <ul className="page-gutter scrollbar-none flex justify-between gap-4 overflow-x-auto py-4">
        {categoryTiles.map(({ label, href, image }) => (
          <li key={label} className="shrink-0">
            <Link href={href} className="group block w-18 text-center lg:w-24">
              <span className="relative block aspect-square overflow-hidden rounded-md bg-mist">
                <SmartImage
                  src={image}
                  alt=""
                  sizes="96px"
                  className="transition-transform duration-500 ease-out group-hover:scale-105"
                />
              </span>
              <span className="mt-2 block type-small font-semibold underline-offset-4 group-hover:underline">
                {label}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
