/** The shop's name and basic details. Rename the shop here and it changes everywhere. */
export const site = {
  name: "Taana",
  description: "Clothing and accessories for women and men, from everyday cotton to festive silk.",
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3001",
  locale: "en-IN",
  currency: "INR",
} as const;
