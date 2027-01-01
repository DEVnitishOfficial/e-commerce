"use client";

import { Download } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { errorMessage } from "@/lib/api/client";
import { sessionApi } from "@/lib/api/session";
import type { Order } from "@/lib/api/types";

// The file is only for this customer, so the browser cannot open its address by itself. We fetch it and save it.
async function saveInvoice(orderId: string, name: string) {
  const file = await sessionApi<Blob>(`/api/orders/${orderId}/invoice`, { asFile: true });
  const address = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = address;
  link.download = name;
  link.click();
  // Some browsers read the file a moment after the click.
  setTimeout(() => URL.revokeObjectURL(address), 60_000);
}

/** Saves the invoice as a PDF. Not there until the shop has confirmed the order. */
export function InvoiceButton({ order }: { order: Pick<Order, "_id" | "invoice"> }) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  // Next.js keeps this page in memory after leaving it. An old message must not stay in it.
  useEffect(() => () => setProblem(""), []);

  if (!order.invoice) return null;
  const name = `${order.invoice.number}.pdf`;
  return (
    <div>
      <Button
        variant="secondary"
        loading={busy}
        onClick={async () => {
          setProblem("");
          setBusy(true);
          try {
            await saveInvoice(order._id, name);
          } catch (error) {
            setProblem(errorMessage(error));
          } finally {
            setBusy(false);
          }
        }}
      >
        {!busy && <Download aria-hidden />}
        Download invoice
      </Button>
      <p role="alert" className="type-small font-medium text-madder not-empty:mt-1.5">
        {problem}
      </p>
    </div>
  );
}
