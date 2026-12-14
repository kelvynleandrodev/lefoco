"use client";

import type { MascotAccessory, MascotMood } from "@/types/book";

interface TicoMascotProps {
  mood?: MascotMood;
  accessory?: MascotAccessory;
  size?: number;
  className?: string;
}

export function TicoMascot({
  mood = "encouraging",
  accessory = "default",
  size = 64,
  className = "",
}: TicoMascotProps) {
  const isCelebrating = mood === "celebrating";
  const isGentle = mood === "gentle";
  const isScanning = mood === "scanning";

  return (
    <div
      className={`relative inline-flex items-center justify-center select-none ${
        isCelebrating ? "animate-bounce-subtle" : "animate-float-slow"
      } ${className}`}
      style={{ width: size, height: size }}
      aria-label="Mascote Tico do LêFoco"
    >
      <svg
        viewBox="0 0 64 64"
        width={size}
        height={size}
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Subtle soft aura */}
        <circle
          cx="32"
          cy="34"
          r="26"
          fill={isScanning ? "rgba(56,189,248,0.16)" : "rgba(16,185,129,0.14)"}
        />

        {/* Accessory: Wizard Hat */}
        {accessory === "wizard" && (
          <g>
            <path d="M18 17L32 2L46 17H18Z" fill="#7C6BFF" />
            <rect x="14" y="15" width="36" height="4" rx="2" fill="#5B4AD1" />
            <circle cx="32" cy="10" r="2" fill="#FBBF24" />
          </g>
        )}

        {/* Accessory: Gold Crown */}
        {accessory === "crown" && (
          <path
            d="M20 15L23 6L29 12L32 4L35 12L41 6L44 15H20Z"
            fill="#F59E0B"
            stroke="#FEF3C7"
            strokeWidth="1.2"
          />
        )}

        {/* Curly hair / chibi puff (nod to Foco mascot) */}
        <circle cx="24" cy="19" r="7" fill="#2A1D19" />
        <circle cx="32" cy="17" r="8" fill="#2A1D19" />
        <circle cx="40" cy="19" r="7" fill="#2A1D19" />
        <circle cx="20" cy="24" r="5" fill="#2A1D19" />
        <circle cx="44" cy="24" r="5" fill="#2A1D19" />

        {/* Head */}
        <rect x="20" y="19" width="24" height="20" rx="8" fill="#C6865C" />

        {/* Headphones accessory */}
        {accessory === "headphones" && (
          <g>
            <path
              d="M17 28C17 18 23 13 32 13C41 13 47 18 47 28"
              stroke="#7C6BFF"
              strokeWidth="3.5"
              strokeLinecap="round"
            />
            <rect x="14" y="25" width="6" height="10" rx="3" fill="#38BDF8" />
            <rect x="44" y="25" width="6" height="10" rx="3" fill="#38BDF8" />
          </g>
        )}

        {/* Glasses frames (signature Foco character glasses!) */}
        <rect
          x="21.5"
          y="25"
          width="9"
          height="7"
          rx="2.5"
          fill="#1B2234"
          stroke="#7DD3FC"
          strokeWidth="1.6"
        />
        <rect
          x="33.5"
          y="25"
          width="9"
          height="7"
          rx="2.5"
          fill="#1B2234"
          stroke="#7DD3FC"
          strokeWidth="1.6"
        />
        <line x1="30.5" y1="28.5" x2="33.5" y2="28.5" stroke="#7DD3FC" strokeWidth="1.6" />

        {/* Eyes */}
        {isGentle ? (
          <>
            <path d="M24 28.5Q26 26.5 28 28.5" stroke="#FFF" strokeWidth="1.6" strokeLinecap="round" />
            <path d="M36 28.5Q38 26.5 40 28.5" stroke="#FFF" strokeWidth="1.6" strokeLinecap="round" />
          </>
        ) : (
          <>
            <circle cx="26" cy="28.5" r="1.6" fill="#FFFFFF" />
            <circle cx="38" cy="28.5" r="1.6" fill="#FFFFFF" />
          </>
        )}

        {/* Smile */}
        {isCelebrating ? (
          <path d="M28 34Q32 38.5 36 34" stroke="#3E1F14" strokeWidth="2" strokeLinecap="round" />
        ) : (
          <path d="M29 34.5Q32 37 35 34.5" stroke="#3E1F14" strokeWidth="1.7" strokeLinecap="round" />
        )}

        {/* Teal hoodie / coat (matching Foco's emerald-teal outfit) */}
        <rect x="21" y="39" width="22" height="15" rx="6" fill="#0F9E84" />
        <rect x="28" y="39" width="8" height="15" fill="#14B8A6" />

        {/* Little open glowing book held in front */}
        <g transform="translate(18 44)">
          <path
            d="M2 3C6 1 11 2 14 4C17 2 22 1 26 3V14C22 12 17 13 14 15C11 13 6 12 2 14V3Z"
            fill="#F8FAFC"
            stroke="#7C6BFF"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <line x1="14" y1="4" x2="14" y2="15" stroke="#7C6BFF" strokeWidth="1.5" />
        </g>

        {/* Sparkle when celebrating or scanning */}
        {(isCelebrating || isScanning) && (
          <g>
            <path
              d="M52 10L53.5 13.5L57 15L53.5 16.5L52 20L50.5 16.5L47 15L50.5 13.5L52 10Z"
              fill="#FBBF24"
            />
            <circle cx="12" cy="14" r="2" fill="#38BDF8" />
          </g>
        )}
      </svg>
    </div>
  );
}
