import { de } from '@/lib/languages/packs/de';
import { en } from '@/lib/languages/packs/en';
import { es } from '@/lib/languages/packs/es';
import { fr } from '@/lib/languages/packs/fr';
import { it } from '@/lib/languages/packs/it';
import { ja } from '@/lib/languages/packs/ja';
import { ko } from '@/lib/languages/packs/ko';
import type { LanguagePack, PackAccent } from '@/lib/languages/types';

/**
 * The language registry. To add a new language, drop a pack file under
 * ./packs, import it, and add it here (plus seed rows in the DB migration).
 * Nothing else in the app needs to change.
 */
const PACKS: LanguagePack[] = [en, es, fr, ja, de, it, ko];

const byId = new Map(PACKS.map((pack) => [pack.id, pack]));

export function getLanguagePacks(): LanguagePack[] {
  return PACKS;
}

export function getPack(languageId: string | null | undefined): LanguagePack | undefined {
  if (!languageId) return undefined;
  return byId.get(languageId);
}

export function getAccent(
  languageId: string | null | undefined,
  accentId: string | null | undefined,
): PackAccent | undefined {
  const pack = getPack(languageId);
  if (!pack || !accentId) return undefined;
  return pack.accents.find((accent) => accent.id === accentId);
}

/** Resolve the Azure locale for a target accent, falling back sensibly. */
export function resolveAzureLocale(
  languageId: string | null | undefined,
  accentId: string | null | undefined,
): string | undefined {
  const accent = getAccent(languageId, accentId);
  if (accent) return accent.azureLocale;
  return getPack(languageId)?.azureLocaleDefault;
}
