import "server-only";
import { cache } from "react";
import { publicCatalogueBrands, publicCatalogueCategories, publicCatalogueContent, publicCatalogueFurniture, publicCatalogueSettings } from "@albayan/api-client/fetch";
import { configureApi, type ContentResponseDto, type PublicSettingsDto } from "@albayan/api-client";
import { API_INTERNAL_URL, REVALIDATE_SECONDS } from "./config";

configureApi({ baseUrl: API_INTERNAL_URL, timeoutMs: 10_000 });

/** Cache tags purged by the API (via /api/revalidate) when an admin publishes a change. */
export const tags = (...t: string[]): RequestInit => ({ next: { revalidate: REVALIDATE_SECONDS, tags: t } }) as RequestInit;

export const getSettings = cache(async (): Promise<PublicSettingsDto> => publicCatalogueSettings(tags("settings")));

export const getContent = cache(async (keys: string[]): Promise<ContentResponseDto["blocks"]> => {
  const res = await publicCatalogueContent({ keys: keys.join(",") } as never, tags("content"));
  return res.blocks;
});

export const getBrands = cache(async () => (await publicCatalogueBrands(tags("brands"))).items);
export const getCategories = cache(async (includeEmpty: boolean) => (await publicCatalogueCategories({ includeEmpty } as never, tags("categories"))).items);
export const getFurniture = cache(async () => (await publicCatalogueFurniture(tags("furniture"))).items);
