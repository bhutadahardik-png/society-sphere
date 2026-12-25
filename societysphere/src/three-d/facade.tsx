/** Realistic facade pieces, generated in code so nothing needs downloading. */
import { Environment, Lightformer } from '@react-three/drei';
import { useLayoutEffect, useMemo, useRef } from 'react';
import { CanvasTexture, InstancedMesh, Object3D, RepeatWrapping, SRGBColorSpace } from 'three';

export type Box = [x: number, y: number, z: number, w: number, h: number, d: number];

/** Many boxes sharing one material, drawn in a single call. */
export function Boxes({ items, color, map, roughness = 0.85, metalness = 0, opacity = 1, emissive = '#000000', glow = 0, shadow = true }: {
  items: Box[]; color: string; map?: CanvasTexture; roughness?: number; metalness?: number; opacity?: number; emissive?: string; glow?: number; shadow?: boolean;
}) {
  const ref = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const o = new Object3D();
    items.forEach(([x, y, z, w, h, d], i) => {
      o.position.set(x, y, z);
      o.scale.set(w, h, d);
      o.updateMatrix();
      mesh.setMatrixAt(i, o.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [items]);
  if (!items.length) return null;
  return (
    <instancedMesh key={items.length} ref={ref} args={[undefined, undefined, items.length]} castShadow={shadow} receiveShadow raycast={() => null}>
      <boxGeometry />
      <meshStandardMaterial color={color} map={map ?? null} roughness={roughness} metalness={metalness} emissive={emissive} emissiveIntensity={glow}
        transparent={opacity < 1} opacity={opacity} depthWrite={opacity >= 0.5} />
    </instancedMesh>
  );
}

/** Fine speckle that stops walls and roads looking like flat plastic. */
export function useGrain(repeat = 2, strength = 28) {
  return useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 128;
    const c = canvas.getContext('2d')!;
    const img = c.createImageData(128, 128);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = 255 - Math.random() * strength;
      img.data.set([v, v, v, 255], i);
    }
    c.putImageData(img, 0, 0);
    const t = new CanvasTexture(canvas);
    t.colorSpace = SRGBColorSpace;
    t.wrapS = t.wrapT = RepeatWrapping;
    t.repeat.set(repeat, repeat);
    return t;
  }, [repeat, strength]);
}

/** Gradient sky plus soft panels for the glass to reflect. */
export function Sky({ dark }: { dark: boolean }) {
  const sky = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 2;
    canvas.height = 256;
    const c = canvas.getContext('2d')!;
    const g = c.createLinearGradient(0, 0, 0, 256);
    (dark ? ['#070b18', '#141d38', '#35365a'] : ['#5f97d6', '#a9cbee', '#eef3f7']).forEach((s, i) => g.addColorStop(i / 2, s));
    c.fillStyle = g;
    c.fillRect(0, 0, 2, 256);
    const t = new CanvasTexture(canvas);
    t.colorSpace = SRGBColorSpace;
    return t;
  }, [dark]);
  return (
    <>
      <primitive attach="background" object={sky} />
      <Environment key={String(dark)} resolution={64} frames={1} environmentIntensity={dark ? 0.15 : 0.35}>
        <color attach="background" args={[dark ? '#1a2342' : '#9fc0e4']} />
        <Lightformer intensity={2} position={[0, 6, 4]} scale={[12, 4, 1]} />
        <Lightformer intensity={1} position={[-8, 2, 2]} scale={[4, 8, 1]} />
        <Lightformer intensity={0.6} position={[8, 1, -4]} scale={[4, 6, 1]} />
      </Environment>
    </>
  );
}
