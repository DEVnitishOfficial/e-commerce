import type { ReactNode } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { SmartImage } from "@/components/ui/smart-image";

type AuthPageProps = { title: string; intro: string; children: ReactNode };

const PHOTO =
  "https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&w=1200&h=1400&q=80";

/** The frame of the login and sign-up pages. */
export function AuthPage({ title, intro, children }: AuthPageProps) {
  return (
    <div className="flex-1 bg-mist py-4 lg:py-10">
      <div className="page-gutter max-w-5xl!">
        <div className="grid overflow-hidden rounded-md bg-white lg:grid-cols-2">
          <div className="p-5 sm:p-10">
            <h1 className="type-h1">{title}</h1>
            <p className="mt-2 text-ink-soft">{intro}</p>
            <div className="mt-7">{children}</div>
          </div>
          <div className="relative max-lg:hidden">
            <SmartImage src={PHOTO} alt="" sizes="(min-width: 1024px) 512px, 1px" />
          </div>
        </div>
      </div>
    </div>
  );
}

export function AuthFormSkeleton() {
  return (
    <div role="status" className="space-y-6">
      <span className="sr-only">Loading the form</span>
      <Skeleton className="h-18" />
      <Skeleton className="h-18" />
      <Skeleton className="h-13" />
    </div>
  );
}
