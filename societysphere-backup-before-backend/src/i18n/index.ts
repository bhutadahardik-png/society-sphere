import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './locales/en/translation.json';
import hi from './locales/hi/translation.json';
import mr from './locales/mr/translation.json';
import type { Lang } from '../types';

export const languages: { code: Lang; label: string }[] = [
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिन्दी' },
  { code: 'mr', label: 'मराठी' },
];

const saved = localStorage.getItem('ss.lang') as Lang | null;

void i18n.use(initReactI18next).init({
  resources: { en: { translation: en }, hi: { translation: hi }, mr: { translation: mr } },
  lng: saved ?? 'en',
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
});

const apply = (lng: string) => { document.documentElement.lang = lng; };
apply(i18n.language);
i18n.on('languageChanged', (lng) => { apply(lng); localStorage.setItem('ss.lang', lng); });

export default i18n;
