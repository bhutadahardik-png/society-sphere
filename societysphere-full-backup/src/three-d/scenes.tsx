import { Canvas, useFrame, type CanvasProps } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { useReducedMotion } from 'motion/react';
import { useMemo, useRef, useState, type ReactNode } from 'react';
import { useTheme } from '../context/ThemeContext';
import type { Row } from '../types';
import { Block, Car, Label, Lights, Tree } from './parts';

function Stage({ children, camera, label }: { children: ReactNode; camera: CanvasProps['camera']; label: string }) {
  const { theme } = useTheme();
  const dark = theme === 'dark';
  return (
    <Canvas shadows="percentage" dpr={[1, 1.5]} camera={camera} aria-label={label} role="img" style={{ touchAction: 'pan-y' }}>
      <color attach="background" args={[dark ? '#141a2a' : '#dbe8fb']} />
      <Lights dark={dark} />
      {children}
    </Canvas>
  );
}

/* ---------- Login: residential community ---------- */

function Tower({ at, floors, width, color }: { at: [number, number, number]; floors: number; width: number; color: string }) {
  const { theme } = useTheme();
  const cols = Math.round(width / 0.55);
  return (
    <group position={at}>
      <Block at={[0, (floors * 0.6) / 2, 0]} size={[width, floors * 0.6, 2]} color={color} />
      <Block at={[0, floors * 0.6 + 0.12, 0]} size={[width * 0.6, 0.24, 1.2]} color="#64748b" />
      {Array.from({ length: floors * cols }, (_, i) => {
        const lit = theme === 'dark' && (i * 7) % 5 < 2;
        return (
          <mesh key={i} position={[((i % cols) - (cols - 1) / 2) * 0.5, Math.floor(i / cols) * 0.6 + 0.34, 1.01]}>
            <planeGeometry args={[0.3, 0.32]} />
            <meshStandardMaterial color={lit ? '#ffd98a' : '#5b7db8'} emissive={lit ? '#ffb84d' : '#000000'} emissiveIntensity={lit ? 0.9 : 0} />
          </mesh>
        );
      })}
    </group>
  );
}

function Rig() {
  const still = useReducedMotion();
  useFrame(({ camera, pointer, clock }, delta) => {
    if (!still) {
      const k = Math.min(1, delta * 1.5);
      camera.position.x += (pointer.x * 3 + Math.sin(clock.elapsedTime * 0.15) * 1.2 - camera.position.x) * k;
      camera.position.y += (7 + pointer.y * 1.2 - camera.position.y) * k;
    }
    camera.lookAt(0, 1.8, 0);
  });
  return null;
}

export function LoginScene() {
  const { theme } = useTheme();
  const dark = theme === 'dark';
  return (
    <Stage camera={{ position: [0, 7, 17], fov: 42 }} label="SocietySphere">
      <Rig />
      <Block at={[0, -0.25, 0]} size={[60, 0.5, 40]} color={dark ? '#24362c' : '#a9c99a'} />
      <Tower at={[-5, 0, -2.5]} floors={8} width={2.8} color="#e8e1d5" />
      <Tower at={[0, 0, -4]} floors={11} width={3.2} color="#d7e0ee" />
      <Tower at={[5, 0, -2.5]} floors={7} width={2.8} color="#efd9c8" />
      {/* roads */}
      <Block at={[0, 0.02, 3.6]} size={[60, 0.03, 1.8]} color="#4b5563" />
      <Block at={[0, 0.03, 1.5]} size={[1.6, 0.03, 4]} color="#4b5563" />
      {Array.from({ length: 16 }, (_, i) => <Block key={i} at={[-15 + i * 2, 0.05, 3.6]} size={[0.8, 0.01, 0.08]} color="#f8fafc" />)}
      {/* entrance gate and boundary wall */}
      <Block at={[-1.1, 0.8, 5]} size={[0.35, 1.6, 0.35]} color="#8b5e3c" />
      <Block at={[1.1, 0.8, 5]} size={[0.35, 1.6, 0.35]} color="#8b5e3c" />
      <Block at={[0, 1.75, 5]} size={[2.9, 0.35, 0.4]} color="#2546c7" />
      <Block at={[-5.3, 0.25, 5]} size={[8, 0.5, 0.18]} color="#cbbfae" />
      <Block at={[5.3, 0.25, 5]} size={[8, 0.5, 0.18]} color="#cbbfae" />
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

export function BuildingScene({ flats, colorOf, floor, selected, onSelect }: { flats: Row[]; colorOf: (f: Row) => string; floor: number; selected: string | null; onSelect: (id: string) => void }) {
  const [hover, setHover] = useState<string | null>(null);
  const still = useReducedMotion();
  return (
    <Stage camera={{ position: [7, 7, 11], fov: 40 }} label="Building">
      <Block at={[0, -0.2, 0]} size={[11, 0.3, 7]} color="#8fae86" />
      {flats.map((f) => {
        const unit = Number(f.number.slice(-1)) - 1;
        const dim = floor && f.floor !== floor;
        const active = hover === f.id || selected === f.id;
        return (
          <group key={f.id} position={[(unit - 1.5) * 1.35, (f.floor - 1) * 0.68 + 0.3, active ? 0.25 : 0]}>
            <mesh
              onClick={(e) => { e.stopPropagation(); if (!dim) onSelect(f.id); }}
              onPointerOver={(e) => { e.stopPropagation(); if (!dim) setHover(f.id); }}
              onPointerOut={() => setHover(null)}>
              <boxGeometry args={[1.25, 0.6, 2]} />
              <meshStandardMaterial color={colorOf(f)} transparent opacity={dim ? 0.15 : 1} emissive={colorOf(f)} emissiveIntensity={active ? 0.45 : 0} />
            </mesh>
            {!dim && <mesh position={[0, 0, 1.01]}><planeGeometry args={[0.7, 0.3]} /><meshStandardMaterial color="#e0f2fe" /></mesh>}
            {active && !dim && <Label at={[0, 0, 1.3]} text={f.id} />}
          </group>
        );
      })}
      <OrbitControls target={[0, 2.7, 0]} enablePan={false} minDistance={8} maxDistance={20} maxPolarAngle={Math.PI / 2.05} enableDamping={!still} />
    </Stage>
  );
}

/* ---------- Parking ---------- */

export function ParkingScene({ slots, selected, onSelect }: { slots: Row[]; selected: string | null; onSelect: (id: string) => void }) {
  const colors = ['#dc2626', '#2563eb', '#e5e7eb', '#f59e0b', '#0d9488', '#7c3aed'];
  return (
    <Stage camera={{ position: [0, 9.5, 9], fov: 45 }} label="Parking">
      <Block at={[0, -0.1, 0]} size={[14, 0.2, 8]} color="#4b5563" />
      {slots.map((s, i) => {
        const x = ((i % 10) - 4.5) * 1.25;
        const z = (Math.floor(i / 10) - 1) * 2.4;
        const free = s.status === 'available';
        const color = selected === s.id ? '#2546c7' : !free ? '#6b7280' : s.kind === 'visitor' ? '#3b82f6' : s.kind === 'ev' ? '#14b8a6' : '#22c55e';
        return (
          <group key={s.id} position={[x, 0, z]}>
            <mesh position={[0, 0.02, 0]} onClick={(e) => { e.stopPropagation(); onSelect(s.id); }} onPointerOver={() => { document.body.style.cursor = 'pointer'; }} onPointerOut={() => { document.body.style.cursor = ''; }}>
              <boxGeometry args={[1.05, 0.04, 1.8]} />
              <meshStandardMaterial color={color} />
            </mesh>
            {!free && <group onClick={(e) => { e.stopPropagation(); onSelect(s.id); }}><Car at={[0, 0.05, 0]} color={colors[i % colors.length]} /></group>}
            <Label flat at={[0, 0.06, 1.1]} text={s.id} width={0.75} />
          </group>
        );
      })}
      <OrbitControls enablePan={false} minDistance={8} maxDistance={20} maxPolarAngle={Math.PI / 2.3} />
    </Stage>
  );
}

/* ---------- Facilities ---------- */

function Water() {
  const ref = useRef<import('three').Mesh>(null);
  const still = useReducedMotion();
  useFrame(({ clock }) => { if (ref.current && !still) ref.current.position.y = 0.28 + Math.sin(clock.elapsedTime * 1.6) * 0.03; });
  return <mesh ref={ref} position={[0, 0.28, 0]}><boxGeometry args={[4.6, 0.1, 2.6]} /><meshStandardMaterial color="#38bdf8" roughness={0.15} transparent opacity={0.9} /></mesh>;
}

export function FacilityScene({ kind }: { kind: 'clubhouse' | 'gym' | 'pool' | 'hall' }) {
  const still = useReducedMotion();
  const seats = useMemo(() => Array.from({ length: 24 }, (_, i) => [((i % 6) - 2.5) * 0.7, Math.floor(i / 6) * 0.65 - 0.3]), []);
  return (
    <Stage camera={{ position: [5.5, 4.5, 6.5], fov: 40 }} label={kind}>
      <Block at={[0, -0.15, 0]} size={[8, 0.3, 6]} color={kind === 'gym' ? '#475569' : kind === 'hall' ? '#b08968' : '#9cc28d'} />
      {kind === 'clubhouse' && (
        <>
          <Block at={[0, 0.8, -0.5]} size={[4, 1.6, 2.4]} color="#f1e4d0" />
          <mesh position={[0, 2.15, -0.5]} rotation={[0, Math.PI / 4, 0]} castShadow><coneGeometry args={[3, 1.1, 4]} /><meshStandardMaterial color="#b4533c" flatShading /></mesh>
          <Block at={[0, 0.5, 0.71]} size={[0.8, 1, 0.05]} color="#6b4226" />
          {[-1.3, 1.3].map((x) => <Block key={x} at={[x, 0.9, 0.71]} size={[0.8, 0.6, 0.05]} color="#7dd3fc" />)}
          <Tree at={[-3, 0, 1.6]} /><Tree at={[3, 0, 1.6]} /><Tree at={[3.2, 0, -2]} scale={1.2} />
        </>
      )}
      {kind === 'pool' && (
        <>
          <Block at={[0, 0.15, 0]} size={[5.2, 0.3, 3.2]} color="#e2e8f0" />
          <Water />
          {[-0.6, 0.6].map((z) => <Block key={z} at={[0, 0.36, z]} size={[4.4, 0.03, 0.05]} color="#f8fafc" />)}
          {[-1.5, 1.5].map((x) => <Block key={x} at={[x, 0.2, 2.3]} size={[0.5, 0.15, 1]} color="#f59e0b" />)}
          <Tree at={[-3.3, 0, -2]} /><Tree at={[3.3, 0, -2]} />
        </>
      )}
      {kind === 'gym' && (
        <>
          <Block at={[0, 1.1, -2.6]} size={[7, 2.2, 0.15]} color="#cbd5e1" />
          {[-2.2, 0].map((x) => (
            <group key={x} position={[x, 0, -0.8]}>
              <Block at={[0, 0.2, 0]} size={[0.8, 0.2, 1.7]} color="#1e293b" />
              <Block at={[0, 0.8, -0.8]} size={[0.8, 1.1, 0.1]} color="#2546c7" />
            </group>
          ))}
          {[0.4, 1.2, 2].map((z) => (
            <group key={z} position={[2.2, 0.3, z - 0.6]}>
              <mesh rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.06, 0.06, 1.3, 10]} /><meshStandardMaterial color="#94a3b8" metalness={0.6} /></mesh>
              {[-0.6, 0.6].map((x) => <mesh key={x} position={[x, 0, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.28, 0.28, 0.18, 16]} /><meshStandardMaterial color="#111827" /></mesh>)}
            </group>
          ))}
        </>
      )}
      {kind === 'hall' && (
        <>
          <Block at={[0, 1.2, -2.6]} size={[7, 2.4, 0.15]} color="#f1e4d0" />
          <Block at={[0, 0.25, -1.8]} size={[4.5, 0.5, 1.3]} color="#7c2d12" />
          <Block at={[0, 1.4, -2.45]} size={[3.2, 1.2, 0.05]} color="#2546c7" />
          {seats.map(([x, z], i) => (
            <group key={i} position={[x, 0, z]}>
              <Block at={[0, 0.25, 0]} size={[0.45, 0.1, 0.4]} color="#d97706" />
              <Block at={[0, 0.5, 0.2]} size={[0.45, 0.45, 0.08]} color="#d97706" />
            </group>
          ))}
        </>
      )}
      <OrbitControls target={[0, 0.6, 0]} enablePan={false} enableZoom={false} autoRotate={!still} autoRotateSpeed={0.8} maxPolarAngle={Math.PI / 2.2} />
    </Stage>
  );
}
