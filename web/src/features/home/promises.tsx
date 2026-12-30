import { promises } from "@/lib/promises";

export function Promises() {
  return (
    <ul className="grid grid-cols-2 gap-x-4 gap-y-6 panel lg:grid-cols-4">
      {promises.map(({ icon: Icon, title, text }) => (
        <li key={title} className="flex items-start gap-3 max-sm:flex-col">
          <span className="grid size-11 shrink-0 place-items-center rounded-md bg-indigo-wash text-indigo">
            <Icon aria-hidden className="size-5.5" />
          </span>
          <div>
            <p className="font-semibold">{title}</p>
            <p className="type-small text-ink-soft">{text}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}
