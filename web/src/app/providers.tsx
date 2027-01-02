"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useEffect, type ReactNode } from "react";
import { userKey } from "@/features/account/user";
import { forgetViews } from "@/features/recent/recent-list";
import { ApiError } from "@/lib/api/client";
import { forgetToken, onSessionEnd, SIGNED_IN_KEY } from "@/lib/api/session";

const createClient = () =>
  new QueryClient({
    defaultOptions: {
      // Otherwise a request without a connection waits silently, and is sent much later.
      mutations: { networkMode: "always" },
      queries: {
        networkMode: "always",
        refetchOnReconnect: true,
        // Asking again only helps when the connection or the API had a problem.
        retry: (count, error) =>
          count < 2 && !(error instanceof ApiError && error.status >= 400 && error.status < 500),
      },
    },
  });

let browserClient: QueryClient | undefined;

// The server must make a new one every time, or visitors would share their data.
const getClient = () => {
  if (typeof window === "undefined") return createClient();
  return (browserClient ??= createClient());
};

export function Providers({ children }: { children: ReactNode }) {
  const client = getClient();

  useEffect(() => {
    // Nothing of the customer may stay behind for the next person at this computer.
    const showVisitor = () => {
      forgetViews();
      client.removeQueries({ predicate: ({ queryKey }) => queryKey[0] !== userKey[0] });
      // A profile that is still on its way must not come back after this.
      void client.cancelQueries({ queryKey: userKey });
      client.setQueryData(userKey, null);
    };
    // Another tab logged in or out. "key" is null when all storage was cleared.
    const followOtherTab = ({ key, newValue }: StorageEvent) => {
      if (key !== SIGNED_IN_KEY && key !== null) return;
      forgetToken();
      if (newValue) void client.invalidateQueries({ queryKey: userKey });
      else showVisitor();
    };

    const stopListening = onSessionEnd(showVisitor);
    window.addEventListener("storage", followOtherTab);
    return () => {
      stopListening();
      window.removeEventListener("storage", followOtherTab);
    };
  }, [client]);

  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
