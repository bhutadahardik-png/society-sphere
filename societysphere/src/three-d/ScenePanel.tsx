import { Box, LayoutGrid } from 'lucide-react';
import { Component, Suspense, useState, type ReactNode } from 'react';
import { Button, Skeleton } from '../components/common/ui';
import { useLang } from '../hooks/useLang';
import { hasWebGL } from './webgl';

export class SceneBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? this.props.fallback : this.props.children; }
}

/** Shows the 3D view with a 2D alternative that also covers missing WebGL. */
export function ScenePanel({ three, flat, height = 'h-[420px]' }: { three: ReactNode; flat: ReactNode; height?: string }) {
  const { t } = useLang();
  const supported = hasWebGL();
  const [mode, setMode] = useState<'3d' | '2d'>(supported && window.innerWidth >= 640 ? '3d' : '2d');
  return (
    <div className="card relative overflow-hidden">
      {supported && (
        <div className="no-print flex justify-end border-b border-line p-2">
          <Button small variant="secondary" onClick={() => setMode((m) => (m === '3d' ? '2d' : '3d'))}>
            {mode === '3d' ? <LayoutGrid className="size-4" /> : <Box className="size-4" />}{t(mode === '3d' ? 'common.view2d' : 'common.view3d')}
          </Button>
        </div>
      )}
      {mode === '3d' ? (
        <div className={height}>
          <SceneBoundary fallback={flat}><Suspense fallback={<Skeleton className="h-full rounded-none" />}>{three}</Suspense></SceneBoundary>
        </div>
      ) : flat}
    </div>
  );
}
