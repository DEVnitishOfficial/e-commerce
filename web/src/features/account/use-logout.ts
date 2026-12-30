"use client";

import { useMutation } from "@tanstack/react-query";
import { endSession } from "@/lib/api/session";

/** Logging out clears the customer's data everywhere. app/providers.tsx does that part. */
export const useLogout = () => useMutation({ mutationFn: endSession });
