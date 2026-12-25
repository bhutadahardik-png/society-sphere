import { Canvas, type CanvasProps } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { useReducedMotion } from 'motion/react';
import { Color } from 'three';
import { useMemo, useState, type ReactNode } from 'react';
import { useTheme } from '../context/ThemeContext';
import type { Row } from '../types';
import { Boxes, Sky, useGrain, type Box } from './facade';
import { Block, Car, Label, Lights, Tree } from './parts';

function Stage({ children, camera, label, still }: { children: ReactNode; camera: CanvasProps['camera']; label: string; still?: boolean }) {
  const { theme } = useTheme();
  const dark = theme === 'dark';
  return (
    <Canvas shadows="percentage" camera={camera}
      // A still scene is drawn once, not 60 times a second, so typing stays smooth.
      frameloop={still ? 'demand' : 'always'} dpr={still ? 1 : [1, 1.5]} onCreated={(s) => { if (still) s.camera.lookAt(0, 1.8, 0); }} aria-label={label} role="img" style={{ touchAction: 'pan-y' }}>
      <Sky dark={dark} />
      <Lights dark={dark} />
      {children}
    </Canvas>
  );
}

/* ---------- Login: residential community ---------- */

function Tower({ at, floors, width, color, accent }: { at: [number, number, number]; floors: number; width: number; color: string; accent: string }) {
  const { theme } = useTheme();
  const dark = theme === 'dark';
  const grain = useGrain(3);
  const parts = useMemo(() => {
    const p: Record<'slab' | 'frame' | 'glass' | 'lit' | 'rail' | 'pane' | 'core', Box[]> = { slab: [], frame: [], glass: [], lit: [], rail: [], pane: [], core: [] };
    const cols = Math.round(width / 0.62);
    const bay = width / cols;
    for (let f = 0; f < floors; f++) {
      const y = f * 0.6;
      p.slab.push([0, y + 0.59, 0, width + 0.08, 0.05, 2.08]);
      for (let c = 0; c < cols; c++) {
        const x = (c - (cols - 1) / 2) * bay;
        const lit = dark && ((f * cols + c) * 7) % 5 < 2;
        const balcony = c === 0 || c === cols - 1;
        const w = balcony ? bay * 0.72 : bay * 0.58;
        const h = balcony ? 0.46 : 0.34;
        const mid = y + (balcony ? 0.28 : 0.31);
        p.frame.push([x, mid, 1.005, w + 0.05, h + 0.05, 0.03]);
        p[lit ? 'lit' : 'glass'].push([x, mid, 1.02, w, h, 0.02]);
        p.frame.push([x, mid, 1.035, 0.018, h, 0.01]);
        if (balcony) {
          p.slab.push([x, y + 0.03, 1.19, bay * 0.94, 0.05, 0.38]);
          p.pane.push([x, y + 0.16, 1.37, bay * 0.92, 0.2, 0.012]);
          p.rail.push([x, y + 0.28, 1.37, bay * 0.94, 0.025, 0.03]);
          for (const dx of [-0.46, 0, 0.46]) p.rail.push([x + dx * bay, y + 0.16, 1.38, 0.018, 0.24, 0.018]);
        } else p.slab.push([x, mid - h / 2 - 0.03, 1.05, w + 0.1, 0.035, 0.1]);
      }
      for (const side of [-1, 1]) for (const z of [-0.5, 0.45]) {
        p.frame.push([side * (width / 2 + 0.005), y + 0.31, z, 0.03, 0.37, 0.4]);
        p.glass.push([side * (width / 2 + 0.02), y + 0.31, z, 0.02, 0.32, 0.35]);
      }
    }
    for (const side of [-1, 1]) p.core.push([side * (width / 2 - bay), (floors * 0.6) / 2, 1.02, 0.09, floors * 0.6, 0.06]);
    return p;
  }, [floors, width, dark]);
  const top = floors * 0.6;
  return (
    <group position={at}>
      <mesh position={[0, top / 2, 0]} castShadow receiveShadow><boxGeometry args={[width, top, 2]} /><meshStandardMaterial color={color} map={grain} roughness={0.92} /></mesh>
      <Boxes items={parts.core} color={accent} map={grain} />
      <Boxes items={parts.slab} color="#d9d4ca" />
      <Boxes items={parts.frame} color="#3b4149" roughness={0.5} metalness={0.4} />
      <Boxes items={parts.glass} color="#4a6076" roughness={0.08} metalness={0.85} shadow={false} />
      <Boxes items={parts.lit} color="#ffd98a" emissive="#ffb04a" glow={0.9} shadow={false} />
      <Boxes items={parts.pane} color="#bcd7e6" roughness={0.05} metalness={0.5} opacity={0.5} shadow={false} />
      <Boxes items={parts.rail} color="#2b3036" roughness={0.35} metalness={0.7} />
      {/* parapet, lift room, water tanks, entrance canopy */}
      <Block at={[0, top + 0.09, 0.98]} size={[width + 0.08, 0.18, 0.08]} color="#d9d4ca" />
      <Block at={[0, top + 0.09, -0.98]} size={[width + 0.08, 0.18, 0.08]} color="#d9d4ca" />
      <Block at={[-width / 2, top + 0.09, 0]} size={[0.08, 0.18, 2]} color="#d9d4ca" />
      <Block at={[width / 2, top + 0.09, 0]} size={[0.08, 0.18, 2]} color="#d9d4ca" />
      <Block at={[0, top + 0.3, -0.3]} size={[width * 0.35, 0.6, 0.9]} color={color} />
      {[-0.32, 0.32].map((x) => <mesh key={x} position={[x * width, top + 0.3, 0.2]} castShadow><cylinderGeometry args={[0.24, 0.24, 0.45, 20]} /><meshStandardMaterial color="#2f3338" roughness={0.6} /></mesh>)}
      <Block at={[0, 0.52, 1.28]} size={[1, 0.07, 0.6]} color={accent} />
    </group>
  );
}

export function LoginScene() {
  const { theme } = useTheme();
  const dark = theme === 'dark';
  const lawn = useGrain(24, 90);
  return (
    <Stage camera={{ position: [0, 7, 17], fov: 42 }} label="SocietySphere" still>
      <mesh position={[0, -0.25, 0]} receiveShadow><boxGeometry args={[60, 0.5, 40]} /><meshStandardMaterial color={dark ? '#2b3b2c' : '#7d9661'} map={lawn} roughness={1} /></mesh>
      <Tower at={[-5, 0, -2.5]} floors={8} width={2.8} color="#e8e1d5" accent="#9a5b43" />
      <Tower at={[0, 0, -4]} floors={11} width={3.2} color="#d7e0ee" accent="#475569" />
      <Tower at={[5, 0, -2.5]} floors={7} width={2.8} color="#efd9c8" accent="#8a6a4f" />
      {/* roads */}
      <Block at={[0, 0.02, 3.6]} size={[60, 0.03, 1.8]} color="#4b5563" />
      <Block at={[0, 0.03, 1.5]} size={[1.6, 0.03, 4]} color="#4b5563" />
      {Array.from({ length: 16 }, (_, i) => <Block key={i} at={[-15 + i * 2, 0.05, 3.6]} size={[0.8, 0.01, 0.08]} color="#f8fafc" />)}
      {/* entrance gate and boundary wall */}
      {[-1.1, 1.1].map((x) => (
        <group key={x}>
          <Block at={[x, 0.65, 5]} size={[0.34, 1.3, 0.34]} color="#b7ab99" />
          <Block at={[x, 1.34, 5]} size={[0.44, 0.08, 0.44]} color="#8d8272" />
          <mesh position={[x, 1.48, 5]}><sphereGeometry args={[0.1, 16, 12]} /><meshStandardMaterial color="#fff4d6" emissive="#ffd27a" emissiveIntensity={dark ? 1.4 : 0.15} /></mesh>
        </group>
      ))}
      {Array.from({ length: 13 }, (_, i) => <Block key={i} at={[-0.9 + i * 0.15, 0.48, 5]} size={[0.025, 0.9, 0.025]} color="#24282e" />)}
      {[0.2, 0.78].map((y) => <Block key={y} at={[0, y, 5]} size={[1.9, 0.035, 0.035]} color="#24282e" />)}
      {[-5.3, 5.3].map((x) => (
        <group key={x}>
          <Block at={[x, 0.22, 5]} size={[8, 0.44, 0.18]} color="#c4bbab" />
          <Block at={[x, 0.47, 5]} size={[8.04, 0.06, 0.24]} color="#8d8272" />
        </group>
      ))}
      {/* parking */}
      <Block at={[5.4, 0.03, 0.8]} size={[5, 0.03, 2.2]} color="#6b7280" />
      {['#dc2626', '#2563eb', '#f8fafc', '#f59e0b'].map((c, i) => <Car key={c} at={[3.8 + i * 1.05, 0.05, 0.8]} color={c} />)}
      <Car at={[-4, 0.05, 3.2]} color="#0d9488" turn={Math.PI / 2} />
      {/* garden */}
      <mesh position={[-4.6, 0.04, 1.1]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[1.5, 32]} /><meshStandardMaterial color={dark ? '#35573f' : '#78b06b'} /></mesh>
      <mesh position={[-4.6, 0.08, 1.1]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[0.55, 24]} /><meshStandardMaterial color="#38bdf8" /></mesh>
      {[[-7.5, 1], [-6.6, 2.4], [-2.6, 2.4], [-2.4, 0], [2.4, 2.3], [8.6, 2], [-9, -2], [9, -1.5], [-2.6, -2], [2.6, -2], [-3, 6.4], [3, 6.4], [7, 6]].map(([x, z], i) => <Tree key={i} at={[x, 0, z]} scale={0.8 + (i % 3) * 0.15} />)}
    </Stage>
  );
}

/* ---------- Building explorer ---------- */

const WALL = new Color('#e9e2d4');

function Flat({ flat, color, dim, active, selected, hover }: { flat: Row; color: string; dim: boolean; active: boolean; selected: () => void; hover: (on: boolean) => void }) {
  const grain = useGrain(1);
  const wall = useMemo(() => `#${WALL.clone().lerp(new Color(color), 0.22).getHexString()}`, [color]);
  const parts = useMemo(() => {
    const frame: Box[] = [[-0.31, 0.01, 1.005, 0.45, 0.35, 0.03], [0.31, -0.03, 1.005, 0.49, 0.48, 0.03], [-0.31, 0.01, 1.035, 0.018, 0.3, 0.01], [0.31, -0.03, 1.035, 0.018, 0.43, 0.01]];
    const glass: Box[] = [[-0.31, 0.01, 1.02, 0.4, 0.3, 0.02], [0.31, -0.03, 1.02, 0.44, 0.43, 0.02]];
    for (const side of [-1, 1]) for (const z of [-0.45, 0.45]) {
      frame.push([side * 0.668, 0.01, z, 0.01, 0.35, 0.4]);
      glass.push([side * 0.676, 0.01, z, 0.01, 0.3, 0.35]);
      frame.push([side * 0.31, 0.01, -1.005, 0.45, 0.35, 0.02]);
      glass.push([side * 0.31, 0.01, -1.018, 0.4, 0.3, 0.02]);
    }
    const slab: Box[] = [[0, 0.32, 0, 1.36, 0.045, 2.08], [0.31, -0.29, 1.19, 0.66, 0.045, 0.38], [-0.31, -0.17, 1.05, 0.52, 0.035, 0.1]];
    const rail: Box[] = [[0.31, -0.02, 1.38, 0.68, 0.025, 0.03], [-0.02, -0.14, 1.38, 0.018, 0.26, 0.018], [0.64, -0.14, 1.38, 0.018, 0.26, 0.018]];
    return { frame, glass, slab, rail, panel: [[0.31, -0.17, 1.37, 0.66, 0.2, 0.02]] as Box[] };
  }, []);
  const opacity = dim ? 0.12 : 1;
  return (
    <group>
      <mesh castShadow={!dim} receiveShadow
        onClick={(e) => { e.stopPropagation(); if (!dim) selected(); }}
        onPointerOver={(e) => { e.stopPropagation(); if (!dim) hover(true); }}
        onPointerOut={() => hover(false)}>
        <boxGeometry args={[1.33, 0.64, 2]} />
        <meshStandardMaterial key={String(dim)} color={wall} map={grain} roughness={0.92} transparent={dim} opacity={opacity} depthWrite={!dim} emissive={color} emissiveIntensity={active ? 0.35 : 0} />
      </mesh>
      <Boxes key={`s${dim}`} items={parts.slab} color="#cfc9bd" opacity={opacity} shadow={!dim} />
      <Boxes key={`f${dim}`} items={parts.frame} color="#3b4149" metalness={0.4} roughness={0.5} opacity={opacity} shadow={!dim} />
      <Boxes key={`g${dim}`} items={parts.glass} color="#4a6076" metalness={0.85} roughness={0.08} opacity={opacity} shadow={false} />
      <Boxes key={`p${dim}`} items={parts.panel} color={color} roughness={0.5} opacity={opacity} emissive={color} glow={active ? 0.5 : 0.12} shadow={!dim} />
      <Boxes key={`r${dim}`} items={parts.rail} color="#2b3036" metalness={0.7} roughness={0.35} opacity={opacity} shadow={!dim} />
      {active && !dim && <Label at={[0, 0.05, 1.55]} text={flat.id} />}
    </group>
  );
}

export function BuildingScene({ flats, colorOf, floor, selected, onSelect }: { flats: Row[]; colorOf: (f: Row) => string; floor: number; selected: string | null; onSelect: (id: string) => void }) {
  const [hover, setHover] = useState<string | null>(null);
  const still = useReducedMotion();
  const top = Math.max(1, ...flats.map((f) => Number(f.floor))) * 0.68 - 0.04;
  return (
    <Stage camera={{ position: [7, 7, 11], fov: 40 }} label="Building">
      <Block at={[0, -0.2, 0]} size={[11, 0.3, 7]} color="#7f9a6c" />
      <Block at={[0, -0.03, 0.3]} size={[6.4, 0.06, 3.6]} color="#b8b2a7" />
      {[-4.4, 4.4].map((x) => [-2, 1.8].map((z) => <Tree key={`${x}${z}`} at={[x, -0.05, z]} />))}
      {flats.map((f) => (
        <group key={f.id} position={[(Number(f.number.slice(-1)) - 2.5) * 1.35, (f.floor - 1) * 0.68 + 0.32, 0]}>
          <Flat flat={f} color={colorOf(f)} dim={Boolean(floor && f.floor !== floor)} active={hover === f.id || selected === f.id}
            selected={() => onSelect(f.id)} hover={(on) => setHover(on ? f.id : null)} />
        </group>
      ))}
      {!floor && (
        <group position={[0, top, 0]}>
          <Block at={[0, 0.08, 0.99]} size={[5.45, 0.18, 0.08]} color="#cfc9bd" />
          <Block at={[0, 0.08, -0.99]} size={[5.45, 0.18, 0.08]} color="#cfc9bd" />
          <Block at={[-2.69, 0.08, 0]} size={[0.08, 0.18, 2]} color="#cfc9bd" />
          <Block at={[2.69, 0.08, 0]} size={[0.08, 0.18, 2]} color="#cfc9bd" />
          <Block at={[0, 0.3, -0.3]} size={[1.3, 0.6, 1]} color="#e9e2d4" />
          {[-1.7, 1.7].map((x) => <mesh key={x} position={[x, 0.3, -0.2]} castShadow><cylinderGeometry args={[0.35, 0.35, 0.55, 24]} /><meshStandardMaterial color="#2f3338" roughness={0.6} /></mesh>)}
        </group>
      )}
      <OrbitControls target={[0, 2.7, 0]} enablePan={false} minDistance={8} maxDistance={20} maxPolarAngle={Math.PI / 2.05} enableDamping={!still} />
    </Stage>
  );
}
