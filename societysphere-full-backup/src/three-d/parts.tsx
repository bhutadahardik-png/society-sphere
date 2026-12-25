/** Building blocks made from simple shapes, so no model files need downloading. */
import { useEffect, useMemo } from 'react';
import { CanvasTexture, SRGBColorSpace } from 'three';
type V = [number, number, number];

export function Block({ at, size, color, rot }: { at: V; size: V; color: string; rot?: V }) {
  return (
    <mesh position={at} rotation={rot} castShadow receiveShadow>
      <boxGeometry args={size} />
      <meshStandardMaterial color={color} />
    </mesh>
  );
}

export function Tree({ at, scale = 1 }: { at: V; scale?: number }) {
  return (
    <group position={at} scale={scale}>
      <mesh position={[0, 0.3, 0]}><cylinderGeometry args={[0.08, 0.12, 0.6, 8]} /><meshStandardMaterial color="#7c5a3a" /></mesh>
      <mesh position={[0, 0.95, 0]} castShadow><icosahedronGeometry args={[0.5, 1]} /><meshStandardMaterial color="#3f8f4f" flatShading /></mesh>
    </group>
  );
}

export function Car({ at, color, turn = 0 }: { at: V; color: string; turn?: number }) {
  return (
    <group position={at} rotation={[0, turn, 0]}>
      <Block at={[0, 0.22, 0]} size={[0.6, 0.22, 1.1]} color={color} />
      <Block at={[0, 0.43, -0.05]} size={[0.52, 0.2, 0.55]} color="#cbd5e1" />
      {[[-0.3, 0.4], [0.3, 0.4], [-0.3, -0.4], [0.3, -0.4]].map(([x, z]) => (
        <mesh key={`${x}${z}`} position={[x, 0.12, z]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.12, 0.12, 0.08, 12]} /><meshStandardMaterial color="#1f2937" /></mesh>
      ))}
    </group>
  );
}

export function Lights({ dark }: { dark: boolean }) {
  return (
    <>
      <hemisphereLight args={[dark ? '#8ea2ff' : '#ffffff', dark ? '#1b2030' : '#9aa58a', dark ? 0.7 : 1.1]} />
      <directionalLight position={[8, 14, 6]} intensity={dark ? 0.7 : 1.6} color={dark ? '#b7c4ff' : '#fff3df'} castShadow shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-18} shadow-camera-right={18} shadow-camera-top={18} shadow-camera-bottom={-18} />
    </>
  );
}

/** Text drawn onto a texture, so labels live inside the 3D scene (no extra DOM). */
export function Label({ at, text, width = 0.9, flat }: { at: V; text: string; width?: number; flat?: boolean }) {
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 96;
    const c = canvas.getContext('2d')!;
    c.fillStyle = '#111827';
    c.beginPath();
    c.roundRect(4, 4, 248, 88, 20);
    c.fill();
    c.fillStyle = '#ffffff';
    c.font = 'bold 52px sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(text, 128, 50);
    const t = new CanvasTexture(canvas);
    t.colorSpace = SRGBColorSpace;
    return t;
  }, [text]);
  useEffect(() => () => texture.dispose(), [texture]);
  return (
    <mesh position={at} rotation={flat ? [-Math.PI / 2, 0, 0] : [0, 0, 0]} raycast={() => null}>
      <planeGeometry args={[width, width * 0.375]} />
      <meshBasicMaterial map={texture} transparent toneMapped={false} />
    </mesh>
  );
}
