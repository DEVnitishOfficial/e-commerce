"use client";

import { ChevronDown } from "lucide-react";
import Link from "next/link";
import { NavigationMenu } from "radix-ui";
import { quickLinks, saleLink, sections } from "./navigation";

const topLink =
  "flex h-10 items-center rounded-sm px-3 type-small font-semibold transition-colors hover:bg-mist data-[state=open]:bg-mist";

export function MainNav() {
  return (
    <NavigationMenu.Root aria-label="Shop" className="relative z-10 -ml-3">
      <NavigationMenu.List className="flex">
        {sections.map((section) => (
          <NavigationMenu.Item key={section.label} className="relative">
            <NavigationMenu.Trigger className={`group gap-1 ${topLink}`}>
              {section.label}
              <ChevronDown
                aria-hidden
                className="size-4 text-ink-soft transition-transform group-data-[state=open]:rotate-180"
              />
            </NavigationMenu.Trigger>
            <NavigationMenu.Content className="absolute top-full left-0 w-60 animate-fade-in pt-2">
              <ul className="rounded-md border border-line bg-white p-2 shadow-float">
                {[
                  { label: `All ${section.label.toLowerCase()}`, href: section.href },
                  ...section.links,
                ].map((link, index) => (
                  <li key={link.href}>
                    <NavigationMenu.Link asChild>
                      <Link
                        href={link.href}
                        className={`block rounded-sm px-3 py-2 hover:bg-mist ${index === 0 ? "font-semibold" : ""}`}
                      >
                        {link.label}
                      </Link>
                    </NavigationMenu.Link>
                  </li>
                ))}
              </ul>
            </NavigationMenu.Content>
          </NavigationMenu.Item>
        ))}
        {quickLinks.map((link) => (
          <NavigationMenu.Item key={link.href}>
            <NavigationMenu.Link asChild>
              <Link href={link.href} className={topLink}>
                {link.label}
              </Link>
            </NavigationMenu.Link>
          </NavigationMenu.Item>
        ))}
        <NavigationMenu.Item>
          <NavigationMenu.Link asChild>
            <Link href={saleLink.href} className={`${topLink} text-madder`}>
              {saleLink.label}
            </Link>
          </NavigationMenu.Link>
        </NavigationMenu.Item>
      </NavigationMenu.List>
    </NavigationMenu.Root>
  );
}
