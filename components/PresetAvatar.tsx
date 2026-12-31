"use client";

export type PresetAvatarDef = {
  id: string;
  key: string;
  label: string;
  kind: "image" | "svg" | "initial";
  src?: string;
};

export const PRESET_AVATARS: ReadonlyArray<PresetAvatarDef> = [
  { id: "owner", key: "preset:owner", label: "黑标 W", kind: "image", src: "/avatars/user-w.jpg" },
  { id: "amber-lens", key: "preset:amber-lens", label: "琥珀光圈", kind: "svg" },
  { id: "slate-director", key: "preset:slate-director", label: "石墨场记", kind: "svg" },
  { id: "teal-wave", key: "preset:teal-wave", label: "青蓝潮汐", kind: "svg" },
  { id: "sunset-reel", key: "preset:sunset-reel", label: "日落胶片", kind: "svg" },
  { id: "violet-studio", key: "preset:violet-studio", label: "星云紫光", kind: "svg" },
  { id: "emerald-cut", key: "preset:emerald-cut", label: "翡翠松影", kind: "svg" },
  { id: "rose-frame", key: "preset:rose-frame", label: "玫瑰画框", kind: "svg" },
  { id: "mono-initial", key: "preset:mono-initial", label: "极简首字", kind: "initial" },
] as const;

export function renderPresetAvatarSvg(id: string, initial: string) {
  switch (id) {
    case "amber-lens":
      return (
        <svg viewBox="0 0 100 100" width="100%" height="100%" aria-hidden="true">
          <defs>
            <linearGradient id="av-amber-bg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#27272a" />
              <stop offset="100%" stopColor="#09090b" />
            </linearGradient>
            <linearGradient id="av-amber-ring" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#fde047" />
              <stop offset="100%" stopColor="#f59e0b" />
            </linearGradient>
          </defs>
          <rect width="100" height="100" fill="url(#av-amber-bg)" />
          <circle cx="50" cy="50" r="30" fill="none" stroke="url(#av-amber-ring)" strokeWidth="6" />
          <circle cx="50" cy="50" r="17" fill="#ffbe18" opacity="0.22" />
          <circle cx="50" cy="50" r="10" fill="url(#av-amber-ring)" />
          <circle cx="46" cy="46" r="3" fill="#fffbeb" opacity="0.9" />
        </svg>
      );
    case "slate-director":
      return (
        <svg viewBox="0 0 100 100" width="100%" height="100%" aria-hidden="true">
          <defs>
            <linearGradient id="av-slate-bg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#334155" />
              <stop offset="100%" stopColor="#0f172a" />
            </linearGradient>
          </defs>
          <rect width="100" height="100" fill="url(#av-slate-bg)" />
          <rect x="23" y="39" width="54" height="36" rx="7" fill="#f8fafc" />
          <path d="M22 33 L73 22 L77 35 L25 45 Z" fill="#ffbe18" />
          <path d="M31 31 L37 42 M46 28 L52 39 M61 25 L67 36" stroke="#18181b" strokeWidth="4.5" strokeLinecap="round" />
          <rect x="33" y="51" width="34" height="4" rx="2" fill="#cbd5e1" />
          <rect x="33" y="60" width="22" height="4" rx="2" fill="#94a3b8" />
        </svg>
      );
    case "teal-wave":
      return (
        <svg viewBox="0 0 100 100" width="100%" height="100%" aria-hidden="true">
          <defs>
            <linearGradient id="av-teal-bg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#2dd4bf" />
              <stop offset="52%" stopColor="#0284c7" />
              <stop offset="100%" stopColor="#1e3a8a" />
            </linearGradient>
          </defs>
          <rect width="100" height="100" fill="url(#av-teal-bg)" />
          <circle cx="72" cy="28" r="14" fill="#ccfbf1" opacity="0.55" />
          <path d="M-4 66 Q26 48 52 64 T106 58 L106 106 L-4 106 Z" fill="#ffffff" opacity="0.22" />
          <path d="M-4 76 Q30 62 56 76 T106 72 L106 106 L-4 106 Z" fill="#ffffff" opacity="0.34" />
        </svg>
      );
    case "sunset-reel":
      return (
        <svg viewBox="0 0 100 100" width="100%" height="100%" aria-hidden="true">
          <defs>
            <linearGradient id="av-sun-bg" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#fb7185" />
              <stop offset="55%" stopColor="#fb923c" />
              <stop offset="100%" stopColor="#facc15" />
            </linearGradient>
          </defs>
          <rect width="100" height="100" fill="url(#av-sun-bg)" />
          <circle cx="50" cy="48" r="24" fill="#fff7ed" opacity="0.92" />
          <path d="M16 70 Q50 56 84 70 L100 100 L0 100 Z" fill="#7c2d12" opacity="0.55" />
          <rect x="24" y="45" width="52" height="6" rx="3" fill="#fb923c" opacity="0.28" />
        </svg>
      );
    case "violet-studio":
      return (
        <svg viewBox="0 0 100 100" width="100%" height="100%" aria-hidden="true">
          <defs>
            <linearGradient id="av-vio-bg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#818cf8" />
              <stop offset="50%" stopColor="#7c3aed" />
              <stop offset="100%" stopColor="#db2777" />
            </linearGradient>
          </defs>
          <rect width="100" height="100" fill="url(#av-vio-bg)" />
          <polygon points="50,20 78,68 22,68" fill="#ffffff" opacity="0.88" />
          <polygon points="50,34 68,66 32,66" fill="#c4b5fd" opacity="0.6" />
          <circle cx="72" cy="28" r="5" fill="#fef08a" opacity="0.9" />
        </svg>
      );
    case "emerald-cut":
      return (
        <svg viewBox="0 0 100 100" width="100%" height="100%" aria-hidden="true">
          <defs>
            <linearGradient id="av-em-bg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#10b981" />
              <stop offset="100%" stopColor="#064e3b" />
            </linearGradient>
          </defs>
          <rect width="100" height="100" fill="url(#av-em-bg)" />
          <path d="M50 18 L78 50 L50 82 L22 50 Z" fill="#d1fae5" opacity="0.22" />
          <path d="M50 28 L68 50 L50 72 L32 50 Z" fill="#ecfdf5" opacity="0.88" />
          <circle cx="50" cy="50" r="8" fill="#059669" />
        </svg>
      );
    case "rose-frame":
      return (
        <svg viewBox="0 0 100 100" width="100%" height="100%" aria-hidden="true">
          <defs>
            <linearGradient id="av-rose-bg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#fda4af" />
              <stop offset="100%" stopColor="#9f1239" />
            </linearGradient>
          </defs>
          <rect width="100" height="100" fill="url(#av-rose-bg)" />
          <path d="M24 38 L24 24 L38 24 M62 24 L76 24 L76 38 M76 62 L76 76 L62 76 M38 76 L24 76 L24 62" fill="none" stroke="#fff1f2" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="50" cy="50" r="11" fill="#fff1f2" opacity="0.92" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 100 100" width="100%" height="100%" aria-hidden="true">
          <defs>
            <linearGradient id="av-mono-bg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#f4f4f5" />
              <stop offset="100%" stopColor="#cbd5e1" />
            </linearGradient>
          </defs>
          <rect width="100" height="100" fill="url(#av-mono-bg)" />
          <text
            x="50"
            y="52"
            textAnchor="middle"
            dominantBaseline="central"
            fill="#18181b"
            fontSize="44"
            fontWeight="800"
            fontFamily="system-ui, -apple-system, sans-serif"
          >
            {initial}
          </text>
        </svg>
      );
  }
}

export function AvatarGraphic({
  avatar,
  username,
  displayName,
  size = 36,
  className = "",
}: {
  avatar?: string;
  username?: string;
  displayName?: string;
  size?: number;
  className?: string;
}) {
  const isOwner = (username || "").toLowerCase() === "wangwenzhi";
  const initial = (displayName || username || "W").trim().slice(0, 1).toUpperCase();
  const effective = avatar || (isOwner ? "preset:owner" : "");

  let content: React.ReactNode;
  if (effective && (effective.startsWith("/api/media/") || effective.startsWith("data:image/"))) {
    content = (
      <img
        src={effective}
        alt={displayName || username || "Avatar"}
        style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
      />
    );
  } else if (effective === "preset:owner") {
    content = (
      <img
        src="/avatars/user-w.jpg"
        alt={displayName || username || "WANGWENZHI"}
        style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
      />
    );
  } else if (effective.startsWith("preset:")) {
    content = renderPresetAvatarSvg(effective.slice("preset:".length), initial);
  } else {
    content = <span>{initial}</span>;
  }

  return (
    <div
      className={`user-w-avatar ${className}`}
      style={{
        width: `${size}px`,
        height: `${size}px`,
        borderRadius: "50%",
        overflow: "hidden",
        backgroundColor: "#18181b",
        color: "#ffbe18",
        display: "grid",
        placeItems: "center",
        flexShrink: 0,
        fontSize: `${Math.max(12, Math.round(size * 0.44))}px`,
        fontWeight: 700,
        boxShadow: "0 2px 8px rgba(0,0,0,0.12)",
      }}
    >
      {content}
    </div>
  );
}
