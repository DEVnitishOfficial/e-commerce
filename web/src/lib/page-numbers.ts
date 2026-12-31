/** First, last and the pages around the current one, such as 1 … 4 5 6 … 12. */
export function pageNumbers(current: number, total: number): (number | "gap")[] {
  const pages: (number | "gap")[] = [];
  for (let page = 1; page <= total; page++) {
    const near = Math.abs(page - current) <= 1 || page === 1 || page === total;
    // A gap that hides a single page would take as much room as the page itself.
    const only = (page === 2 && current === 4) || (page === total - 1 && current === total - 3);
    if (near || only) pages.push(page);
    else if (pages.at(-1) !== "gap") pages.push("gap");
  }
  return pages;
}
