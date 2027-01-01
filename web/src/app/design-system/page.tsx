import { Heart } from "lucide-react";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Message } from "@/components/ui/message";
import { Price } from "@/components/ui/price";
import { Rating } from "@/components/ui/rating";
import { ProductCard, ProductCardSkeleton } from "@/features/catalog/product-card";
import type { Product } from "@/lib/api/types";
import { site } from "@/lib/site";
import { CourierExample, SizePickerExample } from "./examples";

export const metadata: Metadata = { title: "Design system", robots: { index: false } };

const colours = [
  { name: "Ink", className: "bg-ink", use: "Text and strong borders" },
  { name: "Ink soft", className: "bg-ink-soft", use: "Secondary text" },
  { name: "Line strong", className: "bg-line-strong", use: "Borders of inputs" },
  { name: "Line", className: "bg-line", use: "Dividers" },
  { name: "Mist", className: "bg-mist", use: "Quiet backgrounds" },
  { name: "Indigo", className: "bg-indigo", use: "Main actions" },
  { name: "Indigo deep", className: "bg-indigo-deep", use: "Header strip and footer" },
  { name: "Indigo wash", className: "bg-indigo-wash", use: "Information" },
  { name: "Marigold", className: "bg-marigold", use: "Offers, and actions on indigo" },
  { name: "Marigold wash", className: "bg-marigold-wash", use: "Warm sections, warnings" },
  { name: "Madder", className: "bg-madder", use: "Errors and the Sale link" },
  { name: "Leaf", className: "bg-leaf", use: "Savings and success" },
];

const type = [
  { className: "type-display", name: "Display", text: "Woven to be worn" },
  { className: "type-h1", name: "Heading 1", text: "New arrivals this week" },
  { className: "type-h2", name: "Heading 2", text: "Delivery address" },
  { className: "type-h3", name: "Heading 3", text: "Corduroy button dress" },
  { className: "type-lead", name: "Lead", text: "Coats for cold mornings, cotton for warm ones." },
  { className: "", name: "Body", text: "Full sleeves, buttoned cuffs and a relaxed fit. ₹1,999" },
  { className: "type-small", name: "Small", text: "Arrives in three to five days" },
  { className: "type-caption", name: "Caption", text: "Prices include all taxes" },
];

const example: Product = {
  _id: "example",
  title: "Corduroy button dress",
  description: "",
  brand: site.name,
  color: "Maroon",
  imageUrl:
    "https://images.unsplash.com/photo-1585487000160-6ebcfceb0d03?auto=format&fit=crop&w=1200&h=1500&q=80",
  images: [],
  price: 4299,
  discountedPrice: 3439,
  discountPercent: 20,
  sizes: [{ name: "M", quantity: 9 }],
  quantity: 30,
  category: { _id: "example", path: "women/clothing/dresses", name: "Dresses" },
  averageRating: 4.6,
  ratingCount: 18,
  createdAt: "2026-01-01T00:00:00.000Z",
};

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border-t border-line py-10 lg:grid lg:grid-cols-[14rem_1fr] lg:gap-10">
      <h2 className="mb-6 type-h2">{title}</h2>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

export default function DesignSystemPage() {
  return (
    <div className="page-gutter section-gap">
      <h1 className="type-display">Design system</h1>
      <p className="mt-4 mb-12 max-w-2xl type-lead text-ink-soft">
        Every colour, text style and component used in the shop, in one place.
      </p>

      <Part title="Colour">
        <ul className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 xl:grid-cols-4">
          {colours.map(({ name, className, use }) => (
            <li key={name}>
              <div className={`h-20 rounded-md border border-ink/10 ${className}`} />
              <p className="mt-2 font-semibold">{name}</p>
              <p className="type-small text-ink-soft">{use}</p>
            </li>
          ))}
        </ul>
      </Part>

      <Part title="Type">
        <dl className="space-y-7">
          {type.map(({ className, name, text }) => (
            <div key={name}>
              <dt className="type-small text-ink-soft">{name}</dt>
              <dd className={className}>{text}</dd>
            </div>
          ))}
        </dl>
      </Part>

      <Part title="The selvedge">
        <p className="mb-5 max-w-prose">
          The finished edge of woven cloth, with one coloured thread running through it. It marks
          the top of the page, of the footer and of the invoice, and nowhere else.
        </p>
        <div className="selvedge" />
      </Part>

      <Part title="Buttons">
        <div className="flex flex-wrap items-center gap-3">
          <Button>Add to bag</Button>
          <Button variant="secondary">Continue shopping</Button>
          <Button variant="quiet">Cancel</Button>
          <Button variant="danger">Cancel order</Button>
          <Button variant="quiet" size="icon" aria-label="Save">
            <Heart aria-hidden />
          </Button>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Button size="sm">Small</Button>
          <Button>Medium</Button>
          <Button size="lg">Large</Button>
          <Button loading>Placing order</Button>
          <Button disabled>Sold out</Button>
        </div>
        <div className="on-dark mt-4 bg-indigo p-6">
          <Button variant="accent">Shop new arrivals</Button>
        </div>
      </Part>

      <Part title="Forms">
        <div className="grid max-w-2xl gap-6 sm:grid-cols-2">
          <Field label="First name" name="firstName" autoComplete="off" required />
          <Field label="Mobile number" name="mobile" hint="The courier calls this number" />
          <Field
            label="Email"
            name="email"
            required
            defaultValue="asha@example"
            error="Enter a full email address, such as asha@example.com"
          />
          <Field label="Country" name="country" required disabled defaultValue="India" />
          <CourierExample />
        </div>
        <h3 className="mt-9 mb-3 type-h3">Size</h3>
        <SizePickerExample />
      </Part>

      <Part title="Labels and prices">
        <div className="flex flex-wrap gap-2">
          <Badge>Cash on delivery</Badge>
          <Badge tone="info">Shipped</Badge>
          <Badge tone="offer">20% off</Badge>
          <Badge tone="success">Delivered</Badge>
          <Badge tone="warning">Only 3 left</Badge>
          <Badge tone="danger">Cancelled</Badge>
        </div>
        <div className="mt-6 flex flex-wrap gap-x-10 gap-y-3">
          <Price price={1999} discountedPrice={1999} />
          <Price price={4299} discountedPrice={3439} discountPercent={20} />
          <Rating average={4.6} count={18} />
        </div>
      </Part>

      <Part title="Product card">
        <div className="grid max-w-3xl grid-cols-2 gap-6 sm:grid-cols-3">
          <ProductCard product={example} />
          <ProductCard
            product={{
              ...example,
              title: "Sold out dress",
              quantity: 0,
              discountedPrice: 4299,
              discountPercent: 0,
            }}
          />
          <ProductCardSkeleton />
        </div>
      </Part>

      <Part title="Messages">
        <Message title="Your bag is empty" action={<Button>Start shopping</Button>}>
          Pieces you add will wait for you here.
        </Message>
      </Part>
    </div>
  );
}
