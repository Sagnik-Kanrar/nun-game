interface SurvivorPortraitProps {
  compact?: boolean;
}

export function SurvivorPortrait({ compact = false }: SurvivorPortraitProps) {
  if (compact) {
    return (
      <div
        aria-hidden="true"
        className="w-12 h-14 rounded-sm shrink-0 relative overflow-hidden border border-outline-variant/60 bg-gradient-to-b from-[#1D3557] via-[#10141A] to-[#0A0E14]"
      >
        <svg viewBox="0 0 60 70" className="w-full h-full">
          <defs>
            <radialGradient id="surv-thumb-glow" cx="72%" cy="55%" r="55%">
              <stop offset="0%" stopColor="#EEC068" stopOpacity="0.65" />
              <stop offset="100%" stopColor="#EEC068" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width="60" height="70" fill="url(#surv-thumb-glow)" />
          <circle cx="28" cy="24" r="9" fill="#0A0E14" stroke="#B0C7F1" strokeWidth="1" strokeOpacity="0.45" />
          <path
            d="M12 68 C13 46 18 36 28 36 C38 36 43 46 44 68 Z"
            fill="#0A0E14"
            stroke="#EEC068"
            strokeWidth="0.9"
            strokeOpacity="0.35"
          />
          <polygon points="36,42 60,28 60,58" fill="#EEC068" fillOpacity="0.22" />
        </svg>
      </div>
    );
  }

  return (
    <div
      role="img"
      aria-label="The Survivor silhouetted dossier portrait with tactical flashlight"
      className="w-full aspect-[3/4] relative overflow-hidden bg-gradient-to-b from-[#152236] via-[#0E131B] to-[#0A0E14]"
    >
      <svg viewBox="0 0 420 560" className="w-full h-full" preserveAspectRatio="xMidYMid slice">
        <defs>
          <radialGradient id="surv-moon" cx="50%" cy="22%" r="48%">
            <stop offset="0%" stopColor="#B0C7F1" stopOpacity="0.28" />
            <stop offset="65%" stopColor="#1D3557" stopOpacity="0.16" />
            <stop offset="100%" stopColor="#0A0E14" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="surv-beam" x1="0%" y1="50%" x2="100%" y2="40%">
            <stop offset="0%" stopColor="#EEC068" stopOpacity="0.65" />
            <stop offset="35%" stopColor="#EEC068" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#EEC068" stopOpacity="0" />
          </linearGradient>
          <radialGradient id="surv-flare" cx="0%" cy="0%" r="100%">
            <stop offset="0%" stopColor="#FFF2CE" stopOpacity="0.9" />
            <stop offset="40%" stopColor="#EEC068" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#EEC068" stopOpacity="0" />
          </radialGradient>
          <pattern id="frost-grid" width="28" height="28" patternUnits="userSpaceOnUse">
            <path d="M 28 0 L 0 0 0 28" fill="none" stroke="#B0C7F1" strokeOpacity="0.06" strokeWidth="1" />
          </pattern>
        </defs>

        <rect width="420" height="560" fill="url(#surv-moon)" />
        <rect width="420" height="560" fill="url(#frost-grid)" />

        {/* Distant parish archways */}
        <path
          d="M 40 560 L 40 240 Q 40 120 125 90 Q 210 120 210 240 L 210 560"
          fill="none"
          stroke="#B0C7F1"
          strokeOpacity="0.12"
          strokeWidth="2"
        />
        <path
          d="M 210 560 L 210 240 Q 210 120 295 90 Q 380 120 380 240 L 380 560"
          fill="none"
          stroke="#B0C7F1"
          strokeOpacity="0.12"
          strokeWidth="2"
        />

        {/* Delicate snow motes */}
        <circle cx="88" cy="112" r="2" fill="#DFE2EB" fillOpacity="0.4" />
        <circle cx="332" cy="148" r="2.5" fill="#DFE2EB" fillOpacity="0.35" />
        <circle cx="164" cy="76" r="1.5" fill="#B0C7F1" fillOpacity="0.5" />
        <circle cx="280" cy="210" r="2" fill="#EEC068" fillOpacity="0.35" />
        <circle cx="356" cy="296" r="1.5" fill="#DFE2EB" fillOpacity="0.3" />
        <circle cx="62" cy="304" r="2" fill="#B0C7F1" fillOpacity="0.28" />

        {/* Subtle dossier crosshair */}
        <circle cx="210" cy="195" r="86" fill="none" stroke="#B0C7F1" strokeOpacity="0.14" strokeDasharray="4 6" />
        <circle cx="210" cy="195" r="118" fill="none" stroke="#EEC068" strokeOpacity="0.1" />

        {/* Flashlight volumetric cone */}
        <polygon points="274,316 420,175 420,440" fill="url(#surv-beam)" />

        {/* Trench coat silhouette */}
        <path
          d="M 86 560 C 90 410 118 320 162 292 L 194 276 L 226 276 L 260 294 C 296 318 318 395 322 560 Z"
          fill="#0B0F16"
          stroke="#B0C7F1"
          strokeOpacity="0.25"
          strokeWidth="1.5"
        />
        {/* Turned-up coat collar */}
        <path
          d="M 164 294 L 178 248 L 210 264 L 242 248 L 256 294 L 210 318 Z"
          fill="#101622"
          stroke="#EEC068"
          strokeOpacity="0.32"
          strokeWidth="1.4"
        />
        {/* Head silhouette */}
        <ellipse
          cx="210"
          cy="198"
          rx="42"
          ry="52"
          fill="#0A0E14"
          stroke="#B0C7F1"
          strokeOpacity="0.35"
          strokeWidth="1.5"
        />
        {/* Rim light on shoulder & side */}
        <path
          d="M 248 168 C 258 192 254 226 238 244"
          fill="none"
          stroke="#EEC068"
          strokeOpacity="0.55"
          strokeWidth="2"
        />
        <path
          d="M 172 168 C 162 192 166 226 182 244"
          fill="none"
          stroke="#B0C7F1"
          strokeOpacity="0.4"
          strokeWidth="1.5"
        />

        {/* Flashlight body & lens flare */}
        <g transform="translate(248, 304) rotate(-8)">
          <rect x="0" y="0" width="32" height="14" rx="2" fill="#262A31" stroke="#8E9099" strokeWidth="1" />
          <rect x="28" y="-3" width="8" height="20" rx="1" fill="#44474E" stroke="#EEC068" strokeWidth="1" />
        </g>
        <circle cx="284" cy="306" r="24" fill="url(#surv-flare)" />
      </svg>
    </div>
  );
}
