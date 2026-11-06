import { formatDayShort, formatTime } from '../i18n/format.js';
import type { Lang } from '../i18n/strings.js';
import type { Proposal } from '../scenario/types.js';

/** Short label for a proposal, e.g. "Sa 13:00" or "Kino? (Fr 20:00)". */
export function proposalLabel(p: Proposal, lang: Lang): string {
  const when = `${formatDayShort(lang, p.slot)} ${formatTime(lang, p.slot)}`;
  return p.label == null ? when : `${p.label[lang]} (${when})`;
}
