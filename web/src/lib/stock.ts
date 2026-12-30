/** From this number down, customers see how many are left. */
export const LOW_STOCK = 6;

/** For a button or a list of sizes. */
export const sizeLabel = (name: string) => (name === "ONE SIZE" ? "One size" : name);

/** For a sentence about one product: "Size M" or "One size". */
export const sizeText = (name: string) => (name === "ONE SIZE" ? sizeLabel(name) : `Size ${name}`);
