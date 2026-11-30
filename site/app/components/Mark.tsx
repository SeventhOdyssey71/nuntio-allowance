export function Mark({size = 22}: {size?: number}) {
  return (
    <svg viewBox="0 0 22 22" width={size} height={size} aria-hidden="true">
      <rect x="1" y="1" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <rect x="6" y="6" width="10" height="10" fill="currentColor" />
    </svg>
  );
}
