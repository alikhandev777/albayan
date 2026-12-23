"use client";
import { useEffect, useState, type ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "sonner";
import { initApi, refreshSession } from "@/lib/session";

initApi();

export function Providers({ children }: { children: ReactNode }) {
  const [client] = useState(() => new QueryClient({ defaultOptions: { queries: { staleTime: 15_000, retry: (n, e) => n < 1 && !(e as { status?: number }).status, refetchOnWindowFocus: false } } }));
  // Restore the session from the HttpOnly refresh cookie on first load (also after a page reload).
  useEffect(() => { void refreshSession(); }, []);
  return (
    <QueryClientProvider client={client}>
      {children}
      <Toaster position="top-center" richColors closeButton />
    </QueryClientProvider>
  );
}
