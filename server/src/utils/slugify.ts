// "Men's Kurtas" becomes "mens-kurtas".
const slugify = (name: string) =>
  name.toLowerCase().replace(/['’]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export default slugify;
