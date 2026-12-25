/** A picture that only looks like a payment QR code. It holds no data, so no money can be sent. */
import { useLang } from '../../hooks/useLang';

const SIZE = 25;
const CORNERS = [[0, 0], [SIZE - 7, 0], [0, SIZE - 7]];

const filled = (x: number, y: number) => {
  const corner = CORNERS.find(([cx, cy]) => x >= cx - 1 && x <= cx + 7 && y >= cy - 1 && y <= cy + 7);
  if (!corner) return (x * 7 + y * 13 + x * y) % 5 < 2;
  // The distance from the middle of a corner square draws its rings.
  const d = Math.max(Math.abs(x - corner[0] - 3), Math.abs(y - corner[1] - 3));
  return d <= 1 || d === 3;
};

export function DemoQr({ amount }: { amount: string }) {
  const { t } = useLang();
  return (
    <figure className="mb-4 text-center">
      <svg viewBox={`-2 -2 ${SIZE + 4} ${SIZE + 4}`} role="img" aria-label={t('bill.demoQr')} className="mx-auto size-48 rounded-lg border border-line bg-white">
        {Array.from({ length: SIZE * SIZE }, (_, i) => [i % SIZE, Math.floor(i / SIZE)])
          .filter(([x, y]) => filled(x, y))
          .map(([x, y]) => <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill="#000" />)}
      </svg>
      <figcaption className="mt-2">
        <b className="block text-xl">{amount}</b>
        <span className="text-sm text-muted">{t('bill.demoQr')}</span>
      </figcaption>
    </figure>
  );
}
