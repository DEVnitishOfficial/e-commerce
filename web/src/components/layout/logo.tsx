import Link from "next/link";
import { cn } from "@/lib/cn";
import { routes } from "@/lib/routes";
import { site } from "@/lib/site";

export function Logo({ className }: { className?: string }) {
  return (
    <Link
      href={routes.home}
      aria-label={`${site.name}, home`}
      className={cn(
        "text-[1.625rem] leading-none font-extrabold tracking-[-0.045em] lowercase",
        className,
      )}
      style={{ fontStretch: "125%" }}
    >
      {site.name}
    </Link>
  );
}
