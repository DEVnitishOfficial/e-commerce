"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Message } from "@/components/ui/message";

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => console.error(error), [error]);

  return (
    <div className="page-gutter section-gap">
      <Message
        heading="h1"
        title="This page did not load"
        action={<Button onClick={retry}>Try again</Button>}
      >
        Something went wrong on our side. Your bag and orders are safe.
      </Message>
    </div>
  );
}
