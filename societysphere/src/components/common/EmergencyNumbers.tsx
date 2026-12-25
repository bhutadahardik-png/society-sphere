import { Phone } from 'lucide-react';
import { useLang } from '../../hooks/useLang';

/** National helplines in India. Local numbers (hospital, lift, water) are not invented here. */
const CONTACTS = [
  ['police', '112'], ['fire', '101'], ['ambulance', '108'], ['gas', '1906'],
  ['electricity', '1912'], ['women', '1091'], ['child', '1098'], ['disaster', '1078'],
] as const;

export default function EmergencyNumbers() {
  const { t } = useLang();
  return (
    <section className="card p-4">
      <p className="text-sm font-semibold text-warning">{t('emergency.note')}</p>
      <ul className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {CONTACTS.map(([key, number]) => (
          <li key={key}>
            <a href={`tel:${number}`} className="flex items-center gap-3 rounded-lg border border-line p-3 hover:border-primary">
              <Phone className="size-5 shrink-0 text-primary" />
              <span className="min-w-0"><span className="block text-sm text-muted">{t(`emergency.${key}`)}</span><span className="text-lg font-bold">{number}</span></span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
