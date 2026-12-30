import { BadgeIndianRupee, PackageCheck, Truck, Undo2 } from "lucide-react";

// Only what the shop really does today.
const promises = [
  { icon: Truck, title: "Free delivery", text: "On every order, of any size" },
  { icon: BadgeIndianRupee, title: "Cash on delivery", text: "Pay when it reaches you" },
  { icon: PackageCheck, title: "Tracked orders", text: "Follow each step to your door" },
  { icon: Undo2, title: "Easy cancelling", text: "Any time before it is shipped" },
];

export function Promises() {
  return (
    <ul className="grid grid-cols-2 gap-x-4 gap-y-6 panel lg:grid-cols-4">
      {promises.map(({ icon: Icon, title, text }) => (
        <li key={title} className="flex items-start gap-3 max-sm:flex-col">
          <span className="grid size-11 shrink-0 place-items-center rounded-md bg-indigo-wash text-indigo">
            <Icon aria-hidden className="size-5.5" />
          </span>
          <div>
            <h3 className="font-semibold">{title}</h3>
            <p className="type-small text-ink-soft">{text}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}
