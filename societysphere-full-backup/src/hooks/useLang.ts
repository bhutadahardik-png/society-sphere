import { useTranslation } from 'react-i18next';
import type { Lang, Text } from '../types';
import { date, money, num, tx } from '../utils/format';

/** Translation plus language-aware formatting. */
export function useLang() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language as Lang;
  return {
    t, i18n, lang,
    money: (v: number) => money(v, lang),
    num: (v: number) => num(v, lang),
    date: (v?: string) => date(v, lang),
    tx: (v?: Text) => tx(v, lang),
    /** Translate a stored code such as "pending" or "plumbing". */
    v: (code?: string) => (code ? t(`v.${code}`, { defaultValue: code }) : '—'),
  };
}
