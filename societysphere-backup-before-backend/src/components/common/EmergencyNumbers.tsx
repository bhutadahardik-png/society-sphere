import { Phone } from 'lucide-react';
import { useLang } from '../../hooks/useLang';

/** Made-up numbers for the demonstration only. They are deliberately not dialable links. */
const CONTACTS = [
  ['police', '00000 10001'], ['fire', '00000 10002'], ['ambulance', '00000 10003'], ['hospital', '00000 10004'],
  ['bloodBank', '00000 10005'], ['gas', '00000 10006'], ['electricity', '00000 10007'], ['water', '00000 10008'],
  ['lift', '00000 10009'], ['women', '00000 10010'], ['child', '00000 10011'], ['disaster', '00000 10012'],
] as const;

export default function EmergencyNumbers() {
  const { t } = useLang();
  return (
    <section className="card p-4">
      <p className="text-sm font-semibold text-warning">{t('emergency.demo')}</p>
      <ul className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {CONTACTS.map(([key, number]) => (
          <li key={key} className="flex items-center gap-3 rounded-lg border border-line p-3">
            <Phone className="size-5 shrink-0 text-primary" />
            <span className="min-w-0"><span className="block text-sm text-muted">{t(`emergency.${key}`)}</span><span className="text-lg font-bold">{number}</span></span>
          </li>
        ))}
      </ul>
    </section>
  );
}
