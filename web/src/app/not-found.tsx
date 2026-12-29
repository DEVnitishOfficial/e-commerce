import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Message } from "@/components/ui/message";
import { routes } from "@/lib/routes";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <div className="page-gutter section-gap">
      <Message
        heading="h1"
        title="We could not find that page"
        action={
          <Button asChild>
            <Link href={routes.home}>Go to the home page</Link>
          </Button>
        }
      >
        The link may be old, or the page may have moved.
      </Message>
    </div>
  );
}
