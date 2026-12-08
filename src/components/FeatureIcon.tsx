/**
 * FeatureIcon — メニューカード用のアイコン（絵文字に依存せず SVG で描画）
 */
export type FeatureIconName =
  | "cards"
  | "book"
  | "abc"
  | "puzzle"
  | "mic"
  | "game"
  | "chart"
  | "music"
  | "story"
  | "collection";

export default function FeatureIcon({
  name,
  className = "",
}: {
  name: FeatureIconName;
  className?: string;
}) {
  const common = {
    viewBox: "0 0 48 48",
    className,
    "aria-hidden": true as const,
    fill: "none",
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    strokeWidth: 2.6,
  };

  switch (name) {
    case "cards":
      return (
        <svg {...common}>
          <rect x="8" y="12" width="24" height="30" rx="4" fill="#fff8ec" stroke="#e0761f" transform="rotate(-8 20 27)" />
          <rect x="16" y="8" width="24" height="30" rx="4" fill="#fff" stroke="#ff6b6b" />
          <path d="M22 18h12M22 25h9" stroke="#ff6b6b" />
          <text x="28" y="34" textAnchor="middle" fontSize="10" fontWeight="700" fill="#ff6b6b" fontFamily="var(--font-fredoka), sans-serif">
            ABC
          </text>
        </svg>
      );
    case "puzzle":
      return (
        <svg {...common}>
          <path d="M9 30h9a4 4 0 1 1 8 0h9" stroke="#a17bf0" fill="#fff8ec" />
          <rect x="9" y="12" width="12" height="10" rx="3" fill="#4dc9f6" stroke="#2e9ec4" />
          <rect x="23" y="12" width="12" height="10" rx="3" fill="#ffd93d" stroke="#e0b21c" />
          <rect x="9" y="30" width="12" height="10" rx="3" fill="#6cc24a" stroke="#4a9b2f" />
          <rect x="23" y="30" width="12" height="10" rx="3" fill="#ff9f43" stroke="#d9701f" />
        </svg>
      );
    case "book":
      return (
        <svg {...common}>
          <path
            d="M24 12c-4-3-9-4-14-4v26c5 0 10 1 14 4 4-3 9-4 14-4V8c-5 0-10 1-14 4Z"
            fill="#fff8ec"
            stroke="#e0761f"
          />
          <path d="M24 12v26" stroke="#e0761f" />
          <path d="M15 18h5M15 24h5M15 30h5M29 18h4M29 24h4M29 30h4" stroke="#ff6b6b" />
        </svg>
      );
    case "mic":
      return (
        <svg {...common}>
          <rect x="18" y="6" width="12" height="22" rx="6" fill="#ff8fb0" stroke="#e0638b" />
          <path d="M11 22a13 13 0 0 0 26 0" stroke="#e0638b" />
          <path d="M24 35v7M17 42h14" stroke="#a17bf0" />
        </svg>
      );
    case "music":
      return (
        <svg {...common}>
          <path d="M20 34V13l16-3v19" fill="#fff8ec" stroke="#6a4bb5" />
          <circle cx="15" cy="35" r="5" fill="#c9b3f5" stroke="#6a4bb5" />
          <circle cx="31" cy="30" r="5" fill="#c9b3f5" stroke="#6a4bb5" />
          <path d="M20 18l16-3" stroke="#ff8fb0" />
        </svg>
      );
    case "game":
      return (
        <svg {...common}>
          <rect x="6" y="16" width="36" height="18" rx="9" fill="#4dc9f6" stroke="#2e9ec4" />
          <path d="M15 25h6M18 22v6" stroke="#fff" strokeWidth="3" />
          <circle cx="32" cy="23" r="2.6" fill="#ff6b6b" stroke="none" />
          <circle cx="36" cy="28" r="2.6" fill="#ffd93d" stroke="none" />
        </svg>
      );
    case "chart":
      return (
        <svg {...common}>
          <path d="M8 38h32" stroke="#8a5a3b" />
          <rect x="12" y="24" width="7" height="14" rx="3" fill="#ffd93d" stroke="#e0b21c" />
          <rect x="22" y="16" width="7" height="22" rx="3" fill="#6cc24a" stroke="#4a9b2f" />
          <rect x="32" y="10" width="7" height="28" rx="3" fill="#ff8fb0" stroke="#e0638b" />
          <path d="M10 16l7-5 6 4 8-8" stroke="#a17bf0" strokeDasharray="3 3" />
        </svg>
      );
    case "abc":
      return (
        <svg {...common}>
          <rect x="6" y="10" width="14" height="14" rx="4" fill="#ffd93d" stroke="#e0b21c" />
          <rect x="17" y="19" width="14" height="14" rx="4" fill="#4dc9f6" stroke="#2e9ec4" />
          <rect x="28" y="12" width="14" height="14" rx="4" fill="#6cc24a" stroke="#4a9b2f" />
          <text
            x="13"
            y="21"
            textAnchor="middle"
            fontSize="10"
            fontWeight="700"
            fill="#7a4a10"
            stroke="none"
            fontFamily="var(--font-fredoka), sans-serif"
          >
            a
          </text>
          <text
            x="24"
            y="30"
            textAnchor="middle"
            fontSize="10"
            fontWeight="700"
            fill="#12586f"
            stroke="none"
            fontFamily="var(--font-fredoka), sans-serif"
          >
            b
          </text>
          <text
            x="35"
            y="23"
            textAnchor="middle"
            fontSize="10"
            fontWeight="700"
            fill="#2c5f1c"
            stroke="none"
            fontFamily="var(--font-fredoka), sans-serif"
          >
            c
          </text>
        </svg>
      );
    case "story":
      return (
        <svg {...common}>
          <rect x="7" y="10" width="34" height="28" rx="4" fill="#fff8ec" stroke="#c9a227" />
          <path d="M24 10v28" stroke="#c9a227" />
          <path d="M12 18h7M12 24h7M12 30h5M29 18h7M29 24h7M29 30h5" stroke="#e0761f" />
          <path d="M34 6l2.2 4.3 4.3 2.2-4.3 2.2L34 19l-2.2-4.3L27.5 12.5l4.3-2.2Z" fill="#ffd93d" stroke="#e0b21c" strokeWidth="1.4" />
        </svg>
      );
    case "collection":
      return (
        <svg {...common}>
          {/* 本棚（ずかん）。絵文字を使わず、図鑑の背表紙で「集まる」を見せる */}
          <rect x="9" y="13" width="9" height="18" rx="2.5" fill="#a8e07a" stroke="#2f8f4e" />
          <rect x="20" y="9" width="9" height="22" rx="2.5" fill="#ff9f43" stroke="#e0761f" />
          <rect x="31" y="16" width="8" height="15" rx="2.5" fill="#4dc9f6" stroke="#1a6f95" />
          <path d="M6 33h36" stroke="#8a5a3b" strokeWidth="3.4" strokeLinecap="round" />
          <path
            d="M24.5 13.2l1.3 2.7 3 .4-2.2 2.1.5 3-2.6-1.4-2.6 1.4.5-3-2.2-2.1 3-.4Z"
            fill="#ffd93d"
            stroke="#e0b21c"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
        </svg>
      );
  }
}
