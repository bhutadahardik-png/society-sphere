import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import { useLang } from '../../hooks/useLang';
import { languages } from '../../i18n';

export function LanguageSelect() {
  const { t, lang, i18n } = useLang();
  return (
    <select value={lang} onChange={(e) => void i18n.changeLanguage(e.target.value)} aria-label={t('common.language')} className="input !w-auto text-sm">
      {languages.map((l) => <option key={l.code} value={l.code} lang={l.code}>{l.label}</option>)}
    </select>
  );
}

export function ThemeToggle() {
  const { theme, toggle } = useTheme();
  const { t } = useLang();
  const label = t(theme === 'dark' ? 'common.lightMode' : 'common.darkMode');
  return (
    <button type="button" onClick={toggle} aria-label={label} title={label} className="grid size-11 shrink-0 place-items-center rounded-lg border border-line bg-surface hover:bg-raised">
      {theme === 'dark' ? <Sun className="size-5" /> : <Moon className="size-5" />}
    </button>
  );
}
