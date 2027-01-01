import type { ShopOrder } from "@/lib/api/types";

/** Who ordered, and how to reach them. */
export const CustomerText = ({ customer }: { customer: ShopOrder["customer"] }) =>
  customer ? (
    <div className="wrap-anywhere">
      <p className="font-semibold">
        {customer.firstName} {customer.lastName}
      </p>
      <a href={`mailto:${customer.email}`} className="link-stitch">
        {customer.email}
      </a>
      {customer.mobileNo && <p className="text-ink-soft">Mobile: {customer.mobileNo}</p>}
    </div>
  ) : (
    <p className="text-ink-soft">This account no longer exists.</p>
  );
