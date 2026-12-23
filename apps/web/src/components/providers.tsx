"use client";
import { useState, type ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { configureApi } from "@albayan/api-client";
import type { Locale, Messages } from "@albayan/i18n";
import { I18nProvider } from "@/lib/i18n";
import { API_PUBLIC_URL } from "@/lib/config";

configureApi({ baseUrl: API_PUBLIC_URL, timeoutMs: 30_000 });

export function Providers({ locale, messages, children }: { locale: Locale; messages: Messages; children: ReactNode }) {
  // One QueryClient per browser session; server state (settings, search) is owned by TanStack Query, not Zustand.
  const [client] = useState(() => new QueryClient({ defaultOptions: { queries: { staleTime: 60_000, retry: 1, refetchOnWindowFocus: false } } }));
  return (
    <I18nProvider locale={locale} messages={messages}>
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    </I18nProvider>
  );
}
