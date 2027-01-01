import { motion } from 'motion/react';
import { ArrowRight } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button } from '../../components/common/ui';
import { useLang } from '../../hooks/useLang';
import { Brand } from '../../layouts/AuthLayout';

/**
 * The 3D view shown when the app opens. It moves on to the login page by itself.
 * It is a ready-made picture with a slow zoom, so it does not stutter on a slow laptop.
 */
export default function Intro({ onDone }: { onDone: () => void }) {
  const { t } = useLang();
  const [ready, setReady] = useState(false);

  // Count from when the picture appears; on a very slow connection do not wait for ever.
  useEffect(() => {
    const timer = setTimeout(onDone, ready ? 4000 : 10_000);
    return () => clearTimeout(timer);
  }, [ready, onDone]);

  return (
    <main className="relative h-dvh overflow-hidden bg-[#141c45]">
      <picture>
        <source media="(orientation: portrait)" srcSet="/society-tall.jpg" />
        <img src="/society.jpg" alt="" onLoad={() => setReady(true)} onError={onDone} className={`size-full object-cover ${ready ? 'intro-zoom' : 'opacity-0'}`} />
      </picture>
      <motion.div initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} className="absolute inset-x-4 top-4 mx-auto max-w-md rounded-xl lg:right-auto lg:left-8 lg:mx-0 lg:w-80 bg-surface/95 p-5 text-center shadow-lg">
        <div className="flex justify-center"><Brand /></div>
        <p className="mt-2 text-muted">{t('auth.tagline')}</p>
      </motion.div>
      <div className="absolute inset-x-0 bottom-8 flex justify-center">
        <Button onClick={onDone}>{t('auth.continue')}<ArrowRight className="size-4" /></Button>
      </div>
    </main>
  );
}
