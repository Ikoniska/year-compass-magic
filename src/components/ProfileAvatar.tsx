export const AVATARS = [
  { id: "grafit", label: "Grafit", from: "#3a3d42", to: "#7b8088", shape: "circle" },
  { id: "sand", label: "Sand", from: "#d9c3a0", to: "#f3e7d3", shape: "dune" },
  { id: "skog", label: "Skog", from: "#2f5d4a", to: "#7fa88f", shape: "tree" },
  { id: "fjord", label: "Fjord", from: "#2c5d7c", to: "#9cc3d8", shape: "wave" },
  { id: "midnatt", label: "Midnatt", from: "#1b2140", to: "#55609a", shape: "moon" },
] as const;
export type AvatarId = (typeof AVATARS)[number]["id"];

export function ProfileAvatar({ id, initials, size = 40 }: { id?: string | undefined; initials: string; size?: number }) {
  const a = AVATARS.find((x) => x.id === id);
  if (!a) return (
    <span aria-hidden style={{ width: size, height: size, fontSize: size * 0.38 }} className="inline-flex shrink-0 items-center justify-center rounded-full bg-primary/15 font-semibold text-primary">{initials}</span>
  );
  const g = `g-${a.id}`;
  return (
    <svg aria-hidden width={size} height={size} viewBox="0 0 40 40" className="shrink-0 rounded-full">
      <defs><linearGradient id={g} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={a.from} /><stop offset="1" stopColor={a.to} /></linearGradient></defs>
      <rect width="40" height="40" fill={`url(#${g})`} />
      {a.shape === "circle" && <circle cx="20" cy="20" r="9" fill="#fff" opacity=".85" />}
      {a.shape === "dune" && <path d="M0 28 Q12 18 22 26 T40 24 V40 H0Z" fill="#fff" opacity=".7" />}
      {a.shape === "tree" && <path d="M20 9 L29 27 H11Z M18.5 27 h3 v6 h-3Z" fill="#fff" opacity=".85" />}
      {a.shape === "wave" && <path d="M0 22 Q10 15 20 22 T40 22 V40 H0Z M0 30 Q10 24 20 30 T40 30" fill="#fff" opacity=".6" />}
      {a.shape === "moon" && <path d="M24 10 A10 10 0 1 0 30 26 A8 8 0 1 1 24 10Z" fill="#fff" opacity=".9" />}
    </svg>
  );
}
