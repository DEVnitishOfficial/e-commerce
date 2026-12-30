import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Message } from "@/components/ui/message";
import { routes } from "@/lib/routes";

export default function ProductNotFound() {
  return (
    <div className="page-gutter section-gap">
      <Message
        heading="h1"
        title="We could not find that product"
        className="bg-white"
        action={
          <Button asChild>
            <Link href={routes.products()}>See all products</Link>
          </Button>
        }
      >
        It may no longer be sold, or the link may be incomplete.
      </Message>
    </div>
  );
}
