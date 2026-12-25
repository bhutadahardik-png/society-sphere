/** Building blocks made from simple shapes, so no model files need downloading. */
import { RoundedBox } from '@react-three/drei';
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { CanvasTexture, Color, InstancedMesh, Object3D, SRGBColorSpace } from 'three';
type V = [number, number, number];

export function Block({ at, size, color, rot }: { at: V; size: V; color: string; rot?: V }) {
  return (
    <mesh position={at} rotation={rot} castShadow receiveShadow>
      <boxGeometry args={size} />
      <meshStandardMaterial color={color} />
    </mesh>
  );
}

/** Leaf positions spread through a crown; fixed maths, so every render matches. */
const LEAVES = Array.from({ length: 220 }, (_, i) => {
  const y = 1 - (2 * (i + 0.5)) / 220;
  const r = Math.sqrt(1 - y * y);
  const a = i * 2.39996;
  const d = 0.55 + 0.45 * ((i * 0.618) % 1);
  return { x: Math.cos(a) * r * d * 0.55, y: y * d * 0.48 + 1.05, z: Math.sin(a) * r * d * 0.55, s: 0.075 + ((i * 7) % 5) * 0.012, tone: i % 4 };
});
const GREENS = ['#2f5d2c', '#3d6f31', '#4f8038', '#5d8c3f'].map((c) => new Color(c));

export function Tree({ at, scale = 1 }: { at: V; scale?: number }) {
  const ref = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = ref.current!;
    const o = new Object3D();
    LEAVES.forEach((l, i) => {
      o.position.set(l.x, l.y, l.z);
      o.rotation.set(i, i * 2, i * 3);
      o.scale.set(l.s, l.s * 0.7, l.s);
      o.updateMatrix();
      mesh.setMatrixAt(i, o.matrix);
      mesh.setColorAt(i, GREENS[l.tone]);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, []);
  return (
    <group position={at} scale={scale}>
      <mesh position={[0, 0.4, 0]} castShadow><cylinderGeometry args={[0.05, 0.09, 0.8, 10]} /><meshStandardMaterial color="#5c4632" roughness={1} /></mesh>
      <instancedMesh ref={ref} args={[undefined, undefined, LEAVES.length]} castShadow receiveShadow>
        <icosahedronGeometry args={[1, 0]} />
        <meshStandardMaterial roughness={0.9} flatShading />
      </instancedMesh>
    </group>
  );
}

export function Car({ at, color, turn = 0 }: { at: V; color: string; turn?: number }) {
  const paint = <meshStandardMaterial color={color} roughness={0.22} metalness={0.55} />;
  return (
    <group position={at} rotation={[0, turn, 0]}>
      <RoundedBox args={[0.56, 0.22, 1.18]} radius={0.09} position={[0, 0.22, 0]} castShadow>{paint}</RoundedBox>
      <RoundedBox args={[0.5, 0.22, 0.64]} radius={0.1} position={[0, 0.39, -0.07]} castShadow><meshStandardMaterial color="#22303f" roughness={0.06} metalness={0.9} /></RoundedBox>
      <RoundedBox args={[0.44, 0.04, 0.38]} radius={0.018} position={[0, 0.5, -0.08]}>{paint}</RoundedBox>
      {[-0.17, 0.17].map((x) => (
        <group key={x}>
          <Block at={[x, 0.24, 0.591]} size={[0.11, 0.05, 0.01]} color="#f8fafc" />
          <Block at={[x, 0.24, -0.591]} size={[0.11, 0.05, 0.01]} color="#991b1b" />
        </group>
      ))}
      {[[-0.27, 0.37], [0.27, 0.37], [-0.27, -0.37], [0.27, -0.37]].map(([x, z]) => (
        <group key={`${x}${z}`} position={[x, 0.12, z]} rotation={[0, 0, Math.PI / 2]}>
          <mesh castShadow><cylinderGeometry args={[0.12, 0.12, 0.09, 20]} /><meshStandardMaterial color="#14171c" roughness={0.9} /></mesh>
          <mesh><cylinderGeometry args={[0.065, 0.065, 0.095, 12]} /><meshStandardMaterial color="#b9c0c8" metalness={0.8} roughness={0.3} /></mesh>
        </group>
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
