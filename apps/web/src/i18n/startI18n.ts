import { elboCatalog, SOURCE_LOCALE } from "@t3tools/shared/elboWords";
import { initializeGT } from "gt-react";

import { loadOptionalChunk } from "../lib/chunkReloadGuard";
import { SUPPORTED_LOCALES } from "./locales";

// team-layer: English loads its catalog too, in Elbo's words.
async function loadTranslations(locale: string): Promise<unknown> {
  const module: { default: Record<string, unknown> } = await loadOptionalChunk(
    () => import(`./translations/${locale}.json`),
  );
  return elboCatalog(module.default, locale);
}

/** Sets up GT's singletons. `<I18nProvider>` names the locale and GT loads its catalog. */
export function startI18n(sourceLocale: string = SOURCE_LOCALE): void {
  initializeGT({
    defaultLocale: sourceLocale,
    locales: [...new Set([sourceLocale, ...SUPPORTED_LOCALES])],
    loadTranslations,
  });
}
