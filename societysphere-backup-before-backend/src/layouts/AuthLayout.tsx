import { motion } from 'motion/react';
import { Building2 } from 'lucide-react';
import { Suspense, type ReactNode } from 'react';
import { ReadAloud } from '../components/common/ReadAloud';
import { LanguageSelect, ThemeToggle } from '../components/navigation/Preferences';
import { useLang } from '../hooks/useLang';
import { Skyline } from '../components/common/Skyline';
import { LoginScene } from '../three-d/lazy';
import { SceneBoundary } from '../three-d/ScenePanel';
import { hasWebGL } from '../three-d/webgl';

export function Brand() {
  return (
    <span className="flex items-center gap-2 text-lg font-bold">
      <span className="grid size-9 place-items-center rounded-lg bg-primary text-on-primary"><Building2 className="size-5" /></span>
      SocietySphere
    </span>
  );
}

export default function AuthLayout({ children }: { children: ReactNode }) {
  const { t } = useLang();
  const wide = window.matchMedia('(min-width: 1024px)').matches;
  return (
    <div className="grid min-h-screen lg:grid-cols-[1.25fr_1fr]">
      <aside className="relative hidden overflow-hidden lg:block">
        <div className="sticky top-0 h-screen">
          {wide && hasWebGL() ? (
            <SceneBoundary fallback={<Skyline />}><Suspense fallback={<Skyline />}><LoginScene /></Suspense></SceneBoundary>
          ) : <Skyline />}
          <div className="pointer-events-none absolute inset-x-8 top-8 max-w-md rounded-xl bg-surface/95 p-5 shadow-lg">
            <p className="text-2xl font-bold">{t('auth.tagline')}</p>
            <p className="mt-1 text-muted">{t('auth.subTagline')}</p>
          </div>
        </div>
      </aside>
      <main className="flex flex-col p-4 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Brand />
          <div className="flex items-center gap-2"><LanguageSelect /><ReadAloud target={() => document.querySelector('main form')} /><ThemeToggle /></div>
        </div>
        <div className="h-28 overflow-hidden rounded-xl lg:hidden max-lg:mt-4"><Skyline /></div>
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="m-auto w-full max-w-md py-6">{children}</motion.div>
      </main>
    </div>
  );
}
