import { z } from "zod";
import { SALES_DAYS } from "../services/dashboard.service.ts";

// Only these, so nobody can ask the database for ten years at once.
const dashboardSchema = z.object({
  days: z.coerce
    .number()
    .pipe(z.literal(SALES_DAYS, `must be one of ${SALES_DAYS.join(", ")}`))
    .default(30),
});

export { dashboardSchema };

export type DashboardQuery = z.infer<typeof dashboardSchema>;
