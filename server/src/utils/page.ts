import type { PageRequest } from "../validation/common.ts";

/** One page of a list, in the shape that every list of the API has. */
const toPage = <Item>(content: Item[], totalItems: number, { pageNumber, pageSize }: PageRequest) => ({
  content,
  currentPage: pageNumber,
  totalPages: Math.ceil(totalItems / pageSize),
  totalItems,
});

const skipTo = ({ pageNumber, pageSize }: PageRequest) => (pageNumber - 1) * pageSize;

export { skipTo, toPage };
