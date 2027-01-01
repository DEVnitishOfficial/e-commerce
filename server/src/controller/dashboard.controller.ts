import { getDashboard } from "../services/dashboard.service.ts";
import asyncHandler from "../utils/asyncHandler.ts";
import sendSuccess from "../utils/sendSuccess.ts";
import type { ApiRequest } from "../utils/types.ts";
import type { DashboardQuery } from "../validation/dashboard.schema.ts";

const showDashboard = asyncHandler(async (req: ApiRequest<unknown, unknown, DashboardQuery>, res) => {
  sendSuccess(res, { message: "Dashboard fetched", data: await getDashboard(req.query.days) });
});

export { showDashboard };
