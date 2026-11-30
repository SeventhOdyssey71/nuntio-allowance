// 3D illustrations for the landing page: stills (1 frame) and seamless loops (same scenes, moving).
//   npx remotion still src/index.ts HeroArt public/art/hero.png --gl=angle
//   npx remotion render src/index.ts HeroLoop out/hero-loop.mp4 --gl=angle --scale=0.6
import React, {useMemo} from "react";
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from "remotion";
import {ThreeCanvas} from "@remotion/three";
import * as THREE from "three";
import {SVGLoader} from "three/examples/jsm/loaders/SVGLoader.js";
import {MARK_PATH, MARK_W, MARK_H} from "./markPath";

const BLUE = "#0649ff", PINK = "#e8889f", INK = "#141414", PAPER = "#f4f4f1", SUN = "#f2c14e", MIST = "#dfe5f5";
type ArtProps = {bg?: string};

/** Loop phase: 0..2π over the composition (always 0 for a still). */
function usePhase() {
  const f = useCurrentFrame();
  const {durationInFrames} = useVideoConfig();
  const t = durationInFrames > 1 ? f / durationInFrames : 0;
  return {t, p: t * Math.PI * 2, still: durationInFrames <= 1};
}

function useMarkGeometry(depth = 7) {
  return useMemo(() => {
    const data = new SVGLoader().parse(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${MARK_W} ${MARK_H}"><path d="${MARK_PATH}"/></svg>`);
    const shapes = data.paths.flatMap((p) => SVGLoader.createShapes(p));
    const g = new THREE.ExtrudeGeometry(shapes, {depth, bevelEnabled: true, bevelThickness: 1.6, bevelSize: 1.1, bevelSegments: 4, curveSegments: 24});
    g.center();
    g.scale(1, -1, 1);
    return g;
  }, [depth]);
}

function Lights() {
  return (
    <>
      <ambientLight intensity={0.75} />
      <directionalLight position={[6, 10, 8]} intensity={2.2} castShadow shadow-mapSize-width={2048} shadow-mapSize-height={2048} shadow-camera-left={-12} shadow-camera-right={12} shadow-camera-top={12} shadow-camera-bottom={-12} />
      <directionalLight position={[-8, 4, -4]} intensity={0.6} color={MIST} />
    </>
  );
}

function Floor({y = -2, size = 40}: {y?: number; size?: number}) {
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, y, 0]} receiveShadow>
      <planeGeometry args={[size, size]} />
      <shadowMaterial opacity={0.12} />
    </mesh>
  );
}

function Grid({y = -1.99}: {y?: number}) {
  const geo = useMemo(() => {
    const pts: number[] = [];
    for (let i = -10; i <= 10; i++) pts.push(i, 0, -10, i, 0, 10, -10, 0, i, 10, 0, i);
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3)); return g;
  }, []);
  return <lineSegments geometry={geo} position={[0, y, 0]}><lineBasicMaterial color="#d9dbe2" transparent opacity={0.7} /></lineSegments>;
}

const Canvas: React.FC<{children: React.ReactNode; cam: [number, number, number]; fov?: number; look?: [number, number, number]; w: number; h: number; bg?: string}> = ({children, cam, fov = 32, look = [0, 0, 0], w, h, bg}) => (
  <ThreeCanvas width={w} height={h} shadows gl={{antialias: true, alpha: !bg}} camera={{position: cam, fov}} onCreated={({camera}) => camera.lookAt(...look)} style={{background: bg ?? "transparent"}}>
    {bg && <color attach="background" args={[bg]} />}
    {children}
  </ThreeCanvas>
);

// 1. Hero: the Nuntio mark on a Sprite, connectors in orbit, rule cards floating.
export const HeroArt: React.FC<ArtProps> = ({bg}) => {
  const mark = useMarkGeometry();
  const {p} = usePhase();
  const orbit = [
    {c: PINK, a: 0.3, y: 0.6, s: 0.42},
    {c: INK, a: 1.5, y: -0.2, s: 0.34},
    {c: SUN, a: 2.6, y: 0.9, s: 0.3},
    {c: BLUE, a: 3.7, y: 0.1, s: 0.38},
    {c: "#9fb3ff", a: 4.9, y: 0.7, s: 0.26},
  ];
  const cards = [
    {p: [-3.6, 2.7, -1.2], r: [0.1, 0.7, -0.08], c: "#ffffff"},
    {p: [2.4, 3.3, -3.4], r: [0.05, 0.2, 0.06], c: PINK},
    {p: [3.4, 0.9, 2.6], r: [-0.1, 0.35, 0.05], c: "#ffffff"},
  ];
  return (
    <AbsoluteFill style={{background: bg}}>
      <Canvas w={1600} h={1200} cam={[7.5, 5.2, 12.5]} look={[0, 0.6, 0]} bg={bg}>
        <Lights />
        <mesh position={[0, -1.25, 0]} castShadow receiveShadow>
          <boxGeometry args={[4.4, 1.5, 4.4]} />
          <meshStandardMaterial color={PAPER} roughness={0.85} />
        </mesh>
        <lineSegments position={[0, -1.25, 0]}><edgesGeometry args={[new THREE.BoxGeometry(4.42, 1.52, 4.42)]} /><lineBasicMaterial color={INK} /></lineSegments>
        <mesh geometry={mark} scale={0.042} position={[0, 1.75 + Math.sin(p) * 0.12, 0]} rotation={[-0.08, 0.6 + Math.sin(p) * 0.28, 0]} castShadow>
          <meshStandardMaterial color={BLUE} emissive={BLUE} emissiveIntensity={0.28} roughness={0.28} metalness={0.05} />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0.3, 0]}><torusGeometry args={[4.6, 0.012, 8, 200]} /><meshBasicMaterial color={INK} /></mesh>
        {orbit.map((o) => {
          const a = o.a + p;
          return (
            <mesh key={o.a} position={[Math.cos(a) * 4.6, o.y + 0.3 + Math.sin(p * 2 + o.a) * 0.08, Math.sin(a) * 4.6]} castShadow>
              <sphereGeometry args={[o.s, 48, 48]} />
              <meshStandardMaterial color={o.c} roughness={0.4} />
            </mesh>
          );
        })}
        {cards.map((k, i) => (
          <group key={i} position={[k.p[0], k.p[1] + Math.sin(p + i * 2.1) * 0.18, k.p[2]]} rotation={[k.r[0], k.r[1] + Math.sin(p + i) * 0.06, k.r[2]]}>
            <mesh castShadow><boxGeometry args={[2.2, 1.3, 0.08]} /><meshStandardMaterial color={k.c} roughness={0.7} /></mesh>
            <lineSegments><edgesGeometry args={[new THREE.BoxGeometry(2.21, 1.31, 0.09)]} /><lineBasicMaterial color={INK} /></lineSegments>
            <mesh position={[-0.75, 0.38, 0.05]}><planeGeometry args={[0.5, 0.18]} /><meshBasicMaterial color={INK} /></mesh>
            <mesh position={[-0.1, 0.05, 0.05]}><planeGeometry args={[1.8, 0.07]} /><meshBasicMaterial color="#9a9a96" /></mesh>
            <mesh position={[-0.3, -0.18, 0.05]}><planeGeometry args={[1.4, 0.07]} /><meshBasicMaterial color="#9a9a96" /></mesh>
            <mesh position={[0.6, -0.42, 0.05]}><planeGeometry args={[0.7, 0.2]} /><meshBasicMaterial color={i === 1 ? INK : BLUE} /></mesh>
          </group>
        ))}
        <Floor />
        <Grid />
      </Canvas>
    </AbsoluteFill>
  );
};

function Coin({x, z, color, opacity = 1, outline = false}: {x: number; z: number; color: string; opacity?: number; outline?: boolean}) {
  return (
    <group position={[x, -0.55, z]} rotation={[0, 0, Math.PI / 2]}>
      <mesh castShadow><cylinderGeometry args={[0.62, 0.62, 0.2, 64]} /><meshStandardMaterial color={color} roughness={0.35} transparent opacity={opacity} /></mesh>
      {outline && <lineSegments><edgesGeometry args={[new THREE.CylinderGeometry(0.62, 0.62, 0.2, 32)]} /><lineBasicMaterial color={INK} transparent opacity={opacity} /></lineSegments>}
    </group>
  );
}
// fades a coin in over the first 8% of the loop and out over the last 8%, so the loop never jumps
const fade = (t: number) => Math.min(1, Math.max(0, Math.min(t / 0.08, (1 - t) / 0.08)));

// 2. Two gates: the rulebook, then Jev. One payment passes both; one is held at the second.
export const GateArt: React.FC<ArtProps> = ({bg}) => {
  const {t, still} = usePhase();
  const gate = (x: number, color: string, label: number) => (
    <group position={[x, 0, 0]} key={label}>
      {[-1.35, 1.35].map((z) => <mesh key={z} position={[0, 0.3, z]} castShadow><boxGeometry args={[0.32, 3.2, 0.32]} /><meshStandardMaterial color={color} roughness={0.5} /></mesh>)}
      <mesh position={[0, 2.05, 0]} castShadow><boxGeometry args={[0.32, 0.32, 3.02]} /><meshStandardMaterial color={color} roughness={0.5} /></mesh>
      <mesh position={[0, 0.3, 0]}><boxGeometry args={[0.04, 3.2, 2.7]} /><meshStandardMaterial color={color} transparent opacity={0.12} /></mesh>
    </group>
  );
  const ease = (u: number) => u * u * (3 - 2 * u);
  const blueX = still ? 5.4 : -5.4 + 11.2 * t;
  const amberX = still ? 1.3 : -5.4 + 6.7 * ease(Math.min(1, t / 0.55));
  const o = still ? 1 : fade(t);
  return (
    <AbsoluteFill style={{background: bg}}>
      <Canvas w={1600} h={1000} cam={[1.2, 6.8, 14.5]} fov={32} look={[0.9, -0.5, 0]} bg={bg}>
        <Lights />
        <group rotation={[0, -0.62, 0]} position={[-0.4, 0, 0]}>
          <mesh position={[0.5, -1.3, 0]} receiveShadow castShadow><boxGeometry args={[13, 0.12, 3.6]} /><meshStandardMaterial color={PAPER} roughness={0.9} /></mesh>
          <lineSegments position={[0.5, -1.3, 0]}><edgesGeometry args={[new THREE.BoxGeometry(13.02, 0.14, 3.62)]} /><lineBasicMaterial color={INK} /></lineSegments>
          {gate(-1.6, INK, 1)}
          {gate(2.4, PINK, 2)}
          <Coin x={blueX} z={-0.6} color={BLUE} opacity={o} />
          <Coin x={amberX} z={0.7} color={SUN} opacity={o} />
          <Coin x={-4.4} z={0} color="#ffffff" outline />
        </group>
        <Floor y={-1.36} />
      </Canvas>
    </AbsoluteFill>
  );
};

// 3. Receipts: a fanned stack of receipts and the approval that let one through.
export const ReceiptsArt: React.FC<ArtProps> = ({bg}) => {
  const {p} = usePhase();
  const slips = [0, 1, 2, 3, 4];
  return (
    <AbsoluteFill style={{background: bg}}>
      <Canvas w={1600} h={1000} cam={[3.2, 5.6, 7.6]} fov={32} look={[0.4, -0.3, 0]} bg={bg}>
        <Lights />
        {slips.map((i) => (
          <group key={i} position={[i * 0.18 - 0.4, -1.1 + i * 0.12 + (i === 4 ? Math.max(0, Math.sin(p)) * 0.12 : 0), -i * 0.12]} rotation={[-Math.PI / 2, 0, -0.35 + i * (0.16 + Math.sin(p) * 0.025)]}>
            <mesh castShadow receiveShadow><boxGeometry args={[2.6, 3.6, 0.05]} /><meshStandardMaterial color={i === 4 ? "#ffffff" : PAPER} roughness={0.9} /></mesh>
            <lineSegments><edgesGeometry args={[new THREE.BoxGeometry(2.61, 3.61, 0.06)]} /><lineBasicMaterial color={INK} /></lineSegments>
            {i === 4 && <>
              {[1.2, 0.8, 0.4, 0, -0.4].map((y, k) => <mesh key={k} position={[k === 0 ? -0.6 : -0.2, y, 0.04]}><planeGeometry args={[k === 0 ? 1.0 : 1.8, k === 0 ? 0.22 : 0.08]} /><meshBasicMaterial color={k === 0 ? INK : "#9a9a96"} /></mesh>)}
              <mesh position={[0.7, -1.2, 0.04]}><planeGeometry args={[0.9, 0.3]} /><meshBasicMaterial color={BLUE} /></mesh>
            </>}
          </group>
        ))}
        <group position={[2.6, 1.0 + Math.sin(p) * 0.22, 0.6]} rotation={[-0.35, -0.5 + Math.sin(p) * 0.08, 0.08 + Math.sin(p * 2) * 0.03]}>
          <mesh castShadow><boxGeometry args={[2.6, 1.6, 0.08]} /><meshStandardMaterial color="#ffffff" roughness={0.7} /></mesh>
          <mesh position={[0, 0.66, 0.05]}><planeGeometry args={[2.6, 0.28]} /><meshBasicMaterial color={INK} /></mesh>
          <lineSegments><edgesGeometry args={[new THREE.BoxGeometry(2.61, 1.61, 0.09)]} /><lineBasicMaterial color={INK} /></lineSegments>
          <mesh position={[-0.55, -0.42, 0.05]}><planeGeometry args={[1.1, 0.34]} /><meshBasicMaterial color={INK} /></mesh>
          <mesh position={[0.62, -0.42, 0.05]}><planeGeometry args={[0.9, 0.34]} /><meshBasicMaterial color={PINK} /></mesh>
          <mesh position={[-0.2, 0.1, 0.05]}><planeGeometry args={[2.0, 0.08]} /><meshBasicMaterial color="#9a9a96" /></mesh>
        </group>
        <mesh position={[-2.6, 0.6 + Math.abs(Math.sin(p)) * 0.45, 1.2]} castShadow><sphereGeometry args={[0.45, 48, 48]} /><meshStandardMaterial color={PINK} roughness={0.4} /></mesh>
        <mesh position={[-3.2, -0.2 + Math.abs(Math.sin(p + 1.2)) * 0.3, -1.6]} castShadow><sphereGeometry args={[0.3, 48, 48]} /><meshStandardMaterial color={SUN} roughness={0.4} /></mesh>
        <Floor y={-1.2} />
        <Grid y={-1.19} />
      </Canvas>
    </AbsoluteFill>
  );
};
