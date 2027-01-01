"use client";

import { useEffect } from "react";
import "./globals.css";

/** Replaces the whole page when even the header cannot be shown, so it uses nothing else of the website. */
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => reportError(error), [error]);

  return (
    <html lang="en">
      <body className="grid min-h-svh place-items-center bg-mist p-6 text-center text-ink">
        <main>
          <title>This page did not load</title>
          <h1 className="type-h2">This page did not load</h1>
          <p className="mt-2 text-ink-soft">
            Something went wrong on our side. Your bag and orders are safe.
          </p>
          <button
            type="button"
            onClick={retry}
            className="mt-6 h-13 rounded-sm bg-indigo px-7 font-semibold text-white hover:bg-indigo-deep"
          >
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}
