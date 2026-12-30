/** Colours of the products themselves, so they are not part of the shop's own palette. */
const cloth: Record<string, string> = {
  beige: "#dcc7a5",
  black: "#1c1c1f",
  blue: "#3565b0",
  brown: "#7c4f31",
  gold: "#c9a24a",
  green: "#3c7a57",
  grey: "#8f939b",
  maroon: "#6e1f33",
  orange: "#e0732c",
  pink: "#e8a3b1",
  purple: "#6a3f86",
  red: "#c22a33",
  white: "#ffffff",
  yellow: "#eec23c",
};

/** A small sample next to a colour's name. A colour we have no sample for shows its name only. */
export function Swatch({ color }: { color: string }) {
  const background = cloth[color.toLowerCase()];
  if (!background) return null;
  return (
    <span
      aria-hidden
      style={{ background }}
      className="size-4 shrink-0 rounded-sm border border-line-strong"
    />
  );
}
