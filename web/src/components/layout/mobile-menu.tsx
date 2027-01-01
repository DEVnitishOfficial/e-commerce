"use client";

import { ChevronDown, Menu, X } from "lucide-react";
import Link from "next/link";
import { Accordion, Dialog } from "radix-ui";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { routes } from "@/lib/routes";
import { quickLinks, saleLink, sections } from "./navigation";

const row = "flex min-h-13 w-full items-center justify-between type-h3";

export function MobileMenu() {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>
        <Button
          variant="quiet"
          size="icon"
          aria-label="Open menu"
          className="-ml-2 text-white enabled:hover:bg-white/12 lg:hidden"
        >
          <Menu aria-hidden />
        </Button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 animate-fade-in bg-ink/50" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed inset-y-0 left-0 z-50 flex w-[min(22rem,88vw)] animate-slide-in flex-col overflow-y-auto bg-white"
        >
          <div className="flex h-17 shrink-0 items-center justify-between border-b border-line pr-2 pl-5">
            <Dialog.Title className="type-h3">Menu</Dialog.Title>
            <Dialog.Close asChild>
              <Button variant="quiet" size="icon" aria-label="Close menu">
                <X aria-hidden />
              </Button>
            </Dialog.Close>
          </div>
          <nav aria-label="Shop" className="px-5 pb-8">
            <Accordion.Root type="single" collapsible>
              {sections.map((section) => (
                <Accordion.Item
                  key={section.label}
                  value={section.label}
                  className="border-b border-line"
                >
                  <Accordion.Header>
                    <Accordion.Trigger className={`group ${row}`}>
                      {section.label}
                      <ChevronDown
                        aria-hidden
                        className="size-5 transition-transform group-data-[state=open]:rotate-180"
                      />
                    </Accordion.Trigger>
                  </Accordion.Header>
                  <Accordion.Content className="pb-3">
                    <ul>
                      {[{ label: "View all", href: section.href }, ...section.links].map((link) => (
                        <li key={link.href}>
                          <Link
                            href={link.href}
                            onClick={close}
                            className="flex min-h-11 items-center text-ink-soft hover:text-ink"
                          >
                            {link.label}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </Accordion.Content>
                </Accordion.Item>
              ))}
            </Accordion.Root>
            <Link
              href={saleLink.href}
              onClick={close}
              className={`${row} border-b border-line text-madder`}
            >
              {saleLink.label}
            </Link>
            {quickLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={close}
                className={`${row} border-b border-line`}
              >
                {link.label}
              </Link>
            ))}
            <Link href={routes.account} onClick={close} className={`${row} border-b border-line`}>
              My account
            </Link>
            <Link href={routes.orders()} onClick={close} className={`${row} border-b border-line`}>
              My orders
            </Link>
            <Link href={routes.wishlist()} onClick={close} className={row}>
              My wishlist
            </Link>
          </nav>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
