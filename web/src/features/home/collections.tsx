import Link from "next/link";
import { SmartImage } from "@/components/ui/smart-image";
import { collections } from "./content";

export function Collections() {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:gap-4 xl:grid-cols-4">
      {collections.map(({ title, href, items }) => (
        <section key={title} className="flex flex-col panel">
          <h2 className="type-h2">{title}</h2>
          <ul className="mt-4 mb-5 grid grid-cols-2 gap-x-3 gap-y-4">
            {items.map(({ label, href: itemHref, image }) => (
              <li key={label}>
                <Link href={itemHref} className="group block">
                  <span className="relative block aspect-square overflow-hidden rounded-md bg-mist">
                    <SmartImage
                      src={image}
                      alt=""
                      sizes="(min-width: 1280px) 11vw, (min-width: 640px) 22vw, 44vw"
                      className="transition-transform duration-500 ease-out group-hover:scale-105"
                    />
                  </span>
                  <span className="mt-1.5 block type-small font-medium underline-offset-4 group-hover:underline">
                    {label}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <Link href={href} className="mt-auto self-start type-small link-stitch">
            See all <span className="sr-only">in {title}</span>
          </Link>
        </section>
      ))}
    </div>
  );
}
