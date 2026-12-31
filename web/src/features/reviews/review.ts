export const starChoices = [5, 4, 3, 2, 1] as const;
export type Stars = (typeof starChoices)[number];

export const starWords: Record<Stars, string> = {
  1: "Poor",
  2: "Fair",
  3: "Okay",
  4: "Good",
  5: "Excellent",
};

export type Review = {
  _id: string;
  /** Shortened, such as "Asha R." */
  name: string;
  rating: Stars | null;
  review: string;
  reviewedAt: string;
};

export type ReviewPage = {
  content: Review[];
  currentPage: number;
  totalPages: number;
  totalItems: number;
};

export type RatingSummary = {
  averageRating: number;
  ratingCount: number;
  breakdown: Record<Stars, number>;
};

export type OwnReview = {
  /** True once the product has been delivered to this customer. */
  canReview: boolean;
  rating: Stars | null;
  review: string | null;
};

export const REVIEWS_PER_PAGE = 5;

/** The pages in one list. A new review moves the others down, so one can arrive twice. */
export const joinPages = (pages: ReviewPage[]): Review[] => [
  ...new Map(
    pages.flatMap(({ content }) => content).map((review) => [review._id, review]),
  ).values(),
];

/** Such as "1 rating" and "12 ratings". */
export const countText = (count: number, word: string) =>
  `${count} ${word}${count === 1 ? "" : "s"}`;
