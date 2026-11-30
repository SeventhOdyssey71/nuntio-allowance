import React, {useMemo} from "react";
import {AbsoluteFill, Audio, interpolate, OffthreadVideo, Sequence, spring, staticFile, useCurrentFrame, useVideoConfig, Easing, delayRender, continueRender} from "remotion";
import {ThreeCanvas} from "@remotion/three";
import * as THREE from "three";
import timeline from "./timeline.json";

const FPS = 30;
const s = (sec: number) => Math.round(sec * FPS);
const INK = "#15161a";
const MUTED = "#6a6d75";
const BLUE = "#121212";
const PINK = "#e8889f";
const AMBER = "#b7791f";
const GREEN = "#1f8a4c";
const FONT = `"Neue Montreal", "Helvetica Neue", Arial, sans-serif`;
const fontHandle = delayRender("Neue Montreal");
Promise.all([["Regular", "400"], ["Medium", "500"]].map(([n, w]) => new FontFace("Neue Montreal", `url(${staticFile(`fonts/NeueMontreal-${n}.woff2`)})`, {weight: w}).load().then((f) => (document as any).fonts.add(f))))
  .then(() => continueRender(fontHandle)).catch(() => continueRender(fontHandle));
const MONO = `"SF Mono", Menlo, monospace`;

// Film plan (seconds)
const INTRO = 3.5, STACK = 5.5;
type Seg = {key: string; from: number; dur: number; zoom: number; fx: number; fy: number; caption: string; sub?: string; tone?: "allow" | "ask" | "blue"};
const SEGS: Seg[] = [
  {key: "bookAsk", from: 0, dur: 3.0, zoom: 1.05, fx: 0.4, fy: 0.22, caption: "“Buy me an $18 book.”", sub: "You ask in plain words.", tone: "blue"},
  {key: "bookDone", from: 0, dur: 3.8, zoom: 1.38, fx: 0.42, fy: 0.52, caption: "Inside every rule. Jev: 98% it’s what you asked.", sub: "Ollama proposed it. Code and Jev decided it.", tone: "allow"},
  {key: "hpAsk", from: 0, dur: 2.6, zoom: 1.05, fx: 0.4, fy: 0.22, caption: "“Now $399 headphones from Amazon.”", tone: "blue"},
  {key: "hpDone", from: 0, dur: 4.2, zoom: 1.5, fx: 0.79, fy: 0.5, caption: "Over the cap. Not your merchant. It waits for you.", sub: "Nothing happens until you decide.", tone: "ask"},
  {key: "approve", from: 0, dur: 3.4, zoom: 1.22, fx: 0.6, fy: 0.45, caption: "You approve. It runs once.", sub: "An approval waives your limits, never the hard ones.", tone: "allow"},
  {key: "hnDone", from: 0, dur: 3.6, zoom: 1.32, fx: 0.42, fy: 0.62, caption: "It reads only the sites on your list.", sub: "Then saves a note on its own Sprite.", tone: "blue"},
  {key: "receipts", from: 0, dur: 4.4, zoom: 1.1, fx: 0.5, fy: 0.55, caption: "Every action leaves a receipt.", sub: "Rules, receipts and notes persist on the Sprite.", tone: "blue"},
];
const REC_TOTAL = SEGS.reduce((a, x) => a + x.dur, 0);
const OUTRO = 5.5, END = 5;
export const TOTAL = s(INTRO + STACK + REC_TOTAL + OUTRO + END);

// ---------- 3D ----------

function Grid() {
  const geo = useMemo(() => {
    const pts: number[] = [];
    for (let i = -12; i <= 12; i++) { pts.push(i, 0, -12, i, 0, 12, -12, 0, i, 12, 0, i); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3)); return g;
  }, []);
  return <lineSegments geometry={geo} position={[0, -1.6, 0]}><lineBasicMaterial color="#e3e3df" /></lineSegments>;
}

function SpriteCube({t, glow}: {t: number; glow: number}) {
  return (
    <group rotation={[0.35 + Math.sin(t * 0.6) * 0.05, t * 0.5, 0]}>
      <mesh>
        <boxGeometry args={[2, 2, 2]} />
        <meshStandardMaterial color="#f3f3f0" roughness={0.9} transparent opacity={0.35} />
      </mesh>
      <mesh scale={0.62}>
        <boxGeometry args={[2, 2, 2]} />
        <meshStandardMaterial color={PINK} emissive={PINK} emissiveIntensity={0.25 + glow * 0.3} roughness={0.6} />
      </mesh>
      <lineSegments>
        <edgesGeometry args={[new THREE.BoxGeometry(2.02, 2.02, 2.02)]} />
        <lineBasicMaterial color="#121212" />
      </lineSegments>
    </group>
  );
}

const ORBIT = [
  {name: "Ollama Cloud", job: "proposes", color: "#121212"},
  {name: "Rulebook", job: "decides", color: "#121212"},
  {name: "Jev · TypeSafeAI", job: "checks intent", color: PINK},
  {name: "Kimi", job: "backup model", color: "#8c8c88"},
  {name: "Receipts", job: "every action", color: "#121212"},
  {name: "Fly.io Sprite", job: "its home", color: PINK},
];

function Orbiters({t, show}: {t: number; show: number}) {
  return (
    <group>
      {ORBIT.map((o, i) => {
        const a = t * 0.45 + (i / ORBIT.length) * Math.PI * 2;
        const appear = Math.min(1, Math.max(0, show * ORBIT.length - i));
        const r = 3.4;
        return (
          <mesh key={o.name} position={[Math.cos(a) * r, Math.sin(a * 2) * 0.25, Math.sin(a) * r]} scale={0.32 * appear}>
            <sphereGeometry args={[1, 32, 32]} />
            <meshStandardMaterial color={o.color} roughness={0.85} />
          </mesh>
        );
      })}
      <mesh rotation={[Math.PI / 2, 0, 0]} scale={show}>
        <torusGeometry args={[3.4, 0.008, 8, 160]} />
        <meshBasicMaterial color="#121212" />
      </mesh>
    </group>
  );
}

function Scene3D({frame, mode}: {frame: number; mode: "intro" | "stack" | "outro"}) {
  const t = frame / FPS;
  const {width, height} = useVideoConfig();
  const show = mode === "intro" ? 0 : mode === "stack" ? interpolate(frame, [0, s(2.2)], [0, 1], {extrapolateRight: "clamp", easing: Easing.out(Easing.cubic)}) : 1;
  const camZ = mode === "intro" ? interpolate(frame, [0, s(INTRO)], [11, 8.5], {easing: Easing.out(Easing.cubic)}) : mode === "stack" ? 9.5 : interpolate(frame, [0, s(OUTRO)], [9.5, 13], {extrapolateRight: "clamp"});
  const camX = mode === "stack" ? 2.4 : 0;
  return (
    <ThreeCanvas width={width} height={height} camera={{position: [camX, 2.2, camZ], fov: 38}} gl={{antialias: true}} style={{background: "transparent"}}>
      <ambientLight intensity={0.9} />
      <directionalLight position={[5, 8, 6]} intensity={1.6} />
      <pointLight position={[0, 0, 0]} intensity={4} color={PINK} distance={6} />
      <group position={[mode === "stack" ? 2.4 : 0, 0, 0]}>
        <SpriteCube t={t} glow={mode === "outro" ? 0.6 : 0.3} />
        <Orbiters t={t} show={show} />
      </group>
      <Grid />
      <CameraLook x={mode === "stack" ? 2.4 : 0} />
    </ThreeCanvas>
  );
}
function CameraLook({x}: {x: number}) {
  // R3F: point the default camera at the cube each frame
  const ref = React.useRef<THREE.Object3D>(null);
  return <object3D ref={ref} onUpdate={(self) => { const cam = (self as any).parent?.parent?.children?.find?.((c: any) => c.isCamera); cam?.lookAt?.(x, 0, 0); }} />;
}

// ---------- 2D pieces ----------

const Words = ({text, at, size, color = INK, weight = 600, delay = 0}: {text: string; at: number; size: number; color?: string; weight?: number; delay?: number}) => {
  const frame = useCurrentFrame();
  const p = spring({frame: frame - at - delay, fps: FPS, config: {damping: 200}});
  return <div style={{fontFamily: FONT, fontSize: size, fontWeight: weight >= 600 ? 500 : weight, color, letterSpacing: "-0.04em", lineHeight: 1.05, opacity: p, transform: `translateY(${(1 - p) * 24}px)`}}>{text}</div>;
};

function Intro() {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{background: "#ffffff"}}>
      <Scene3D frame={frame} mode="intro" />
      <AbsoluteFill style={{justifyContent: "flex-end", padding: "0 0 120px 140px"}}>
        <Words text="Allowance" at={s(0.4)} size={128} />
        <div style={{height: 18}} />
        <Words text="A personal agent with an allowance." at={s(1.1)} size={44} color={MUTED} weight={500} />
      </AbsoluteFill>
      <Tag text="BUILT FOR HACKSGIVING · FLY.IO SPRITES" />
    </AbsoluteFill>
  );
}

function Stack() {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{background: "#ffffff"}}>
      <Scene3D frame={frame} mode="stack" />
      <AbsoluteFill style={{padding: "150px 0 0 140px", gap: 0}}>
        <Words text="The agent proposes." at={0} size={70} />
        <Words text="Your rules decide." at={s(0.6)} size={70} />
        <Words text="Jev checks it’s what you meant." at={s(1.2)} size={70} color={MUTED} />
        <div style={{marginTop: 56, display: "grid", gap: 14}}>
          {ORBIT.map((o, i) => {
            const p = spring({frame: frame - s(1.8) - i * 5, fps: FPS, config: {damping: 200}});
            return (
              <div key={o.name} style={{display: "flex", alignItems: "center", gap: 16, opacity: p, transform: `translateX(${(1 - p) * -20}px)`, fontFamily: FONT}}>
                <span style={{width: 14, height: 14, background: o.color}} />
                <span style={{fontSize: 30, fontWeight: 500, color: INK, width: 300}}>{o.name}</span>
                <span style={{fontSize: 22, fontFamily: MONO, color: MUTED, textTransform: "uppercase", letterSpacing: "0.06em"}}>{o.job}</span>
              </div>
            );
          })}
        </div>
      </AbsoluteFill>
      <Tag text="EVERY KEY STAYS IN A SPRITES CONNECTOR" />
    </AbsoluteFill>
  );
}

function Tag({text}: {text: string}) {
  return <div style={{position: "absolute", top: 64, left: 140, fontFamily: MONO, fontSize: 20, letterSpacing: "0.08em", color: MUTED}}>{text}</div>;
}

function RecSeg({seg, index}: {seg: Seg & {src: number; speed: number}; index: number}) {
  const frame = useCurrentFrame();
  const len = s(seg.dur);
  const z = interpolate(frame, [0, len], [seg.zoom * 0.97, seg.zoom], {extrapolateRight: "clamp"});
  const enter = spring({frame, fps: FPS, config: {damping: 200}, durationInFrames: 12});
  const cap = spring({frame: frame - 4, fps: FPS, config: {damping: 200}});
  const toneColor = INK;
  // the page is 1440x1000 shown in a 1600x1111 window; zoom about the focus point
  const W = 1600, H = 1111;
  const tx = (0.5 - seg.fx) * W * (z - 1), ty = (0.5 - seg.fy) * H * (z - 1);
  return (
    <AbsoluteFill style={{background: "#e8889f"}}>
      <div style={{position: "absolute", left: (1920 - W) / 2, top: 34, width: W, height: H * 0.78, overflow: "hidden", boxShadow: "8px 8px 0 #121212", border: "1px solid #121212", background: "#fff", opacity: index === 0 ? enter : 1}}>
        <div style={{width: W, height: H, transform: `translate(${tx}px, ${ty}px) scale(${z})`, transformOrigin: "50% 50%"}}>
          <OffthreadVideo src={staticFile("rec.mp4")} startFrom={seg.src} playbackRate={seg.speed} muted style={{width: W, height: H}} />
        </div>
      </div>
      <div style={{position: "absolute", left: 160, bottom: 56, right: 160, display: "flex", alignItems: "flex-end", justifyContent: "space-between", opacity: cap, transform: `translateY(${(1 - cap) * 16}px)`}}>
        <div>
          <div style={{fontFamily: FONT, fontSize: 46, fontWeight: 500, color: INK, letterSpacing: "-0.02em"}}>{seg.caption}</div>
          {seg.sub && <div style={{fontFamily: FONT, fontSize: 26, color: "rgba(18,18,18,0.78)", marginTop: 6}}>{seg.sub}</div>}
        </div>
        <div style={{fontFamily: MONO, fontSize: 18, color: toneColor, letterSpacing: "0.08em", whiteSpace: "nowrap"}}>● LIVE ON A FLY.IO SPRITE</div>
      </div>
    </AbsoluteFill>
  );
}

function Outro() {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{background: "#ffffff"}}>
      <Scene3D frame={frame} mode="outro" />
      <AbsoluteFill style={{justifyContent: "center", alignItems: "center", textAlign: "center"}}>
        <div style={{padding: "44px 64px", background: "#ffffff", border: "1px solid #121212", boxShadow: "8px 8px 0 #121212", display: "grid", gap: 18,
          opacity: interpolate(frame, [0, 10], [0, 1], {extrapolateRight: "clamp"})}}>
          <Words text="Sprites keep credentials out of the computer." at={s(0.3)} size={56} />
          <Words text="Allowance keeps authority out of the model." at={s(1.4)} size={56} color={MUTED} />
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
}

function EndCard() {
  const frame = useCurrentFrame();
  const p = spring({frame, fps: FPS, config: {damping: 200}});
  return (
    <AbsoluteFill style={{background: "#ffffff", justifyContent: "center", alignItems: "center", textAlign: "center", fontFamily: FONT}}>
      <div style={{opacity: p, transform: `scale(${0.96 + p * 0.04})`}}>
        <div style={{fontSize: 120, fontWeight: 500, color: INK, letterSpacing: "-0.04em"}}>Allowance</div>
        <div style={{fontSize: 36, color: MUTED, marginTop: 14}}>The agent proposes. Your rules decide.</div>
        <div style={{fontSize: 26, fontFamily: MONO, color: INK, marginTop: 48, background: PINK, display: "inline-block", padding: "6px 14px"}}>github.com/SeventhOdyssey71/nuntio-allowance</div>
        <div style={{fontSize: 20, fontFamily: MONO, color: MUTED, marginTop: 22, letterSpacing: "0.08em"}}>FLY.IO SPRITES · OLLAMA CLOUD · JEV BY TYPESAFEAI · #HACKSGIVING</div>
      </div>
    </AbsoluteFill>
  );
}

export const Film: React.FC = () => {
  const segs = SEGS.map((x) => ({...x, ...(timeline as any)[x.key]}));
  let at = s(INTRO + STACK);
  const placed = segs.map((x) => { const from = at; at += s(x.dur); return {...x, start: from}; });
  return (
    <AbsoluteFill style={{background: "#ffffff"}}>
      {(timeline as any).music && <Audio src={staticFile("music.mp3")} volume={(f) => interpolate(f, [0, 20, TOTAL - 45, TOTAL], [0, 0.6, 0.6, 0], {extrapolateRight: "clamp"})} />}
      <Sequence durationInFrames={s(INTRO)}><Intro /></Sequence>
      <Sequence from={s(INTRO)} durationInFrames={s(STACK)}><Stack /></Sequence>
      {placed.map((x, i) => <Sequence key={x.key} from={x.start} durationInFrames={s(x.dur)}><RecSeg seg={x} index={i} /></Sequence>)}
      <Sequence from={at} durationInFrames={s(OUTRO)}><Outro /></Sequence>
      <Sequence from={at + s(OUTRO)} durationInFrames={s(END)}><EndCard /></Sequence>
    </AbsoluteFill>
  );
};
