import {MARK_PATH, MARK_VIEWBOX} from "./markPath";

/** The Nuntio mark (traced from the brand files) and the wordmark. */
export function NuntioMark({size = 24, color = "currentColor"}: {size?: number; color?: string}) {
  return (
    <svg viewBox={MARK_VIEWBOX} width={size} height={size} aria-hidden="true">
      <path d={MARK_PATH} fill={color} />
    </svg>
  );
}

export function Logo({size = 24, sub}: {size?: number; sub?: string}) {
  return (
    <span className="logo">
      <NuntioMark size={size} color="var(--color-brand)" />
      <span className="logo-word">nuntio</span>{sub && <>{" "}<span className="logo-sub">{sub}</span></>}
    </span>
  );
}
