import { useState } from "react";

// Hero illustration: a hand-drawn SVG coupe with animated headlight beam.
// To use a real photo instead, drop it at frontend/public/images/hero-car.jpg - it is layered in automatically.
export default function CarArt({ className = "" }) {
  const [photo, setPhoto] = useState(true);
  return (
    <div className={`relative ${className}`}>
      {photo && (
        <img
          src="/images/hero-car.jpg"
          alt="Premium car"
          onError={() => setPhoto(false)}
          className="absolute inset-0 z-10 h-full w-full rounded-3xl object-cover"
        />
      )}
      <svg viewBox="0 0 900 420" role="img" aria-label="Illustration of a sports coupe with its headlights on" className="h-auto w-full">
        <defs>
          <linearGradient id="body" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#2a4f9c" /><stop offset=".45" stopColor="#14275a" /><stop offset="1" stopColor="#0a1330" />
          </linearGradient>
          <linearGradient id="glass" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#7fe9ff" stopOpacity=".85" /><stop offset="1" stopColor="#2f7bff" stopOpacity=".35" />
          </linearGradient>
          <linearGradient id="rim" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#22d3ee" /><stop offset="1" stopColor="#2f7bff" />
          </linearGradient>
          <linearGradient id="beamg" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#bff6ff" stopOpacity=".85" /><stop offset="1" stopColor="#22d3ee" stopOpacity="0" />
          </linearGradient>
          <radialGradient id="floor" cx=".5" cy=".5" r=".5">
            <stop offset="0" stopColor="#2f7bff" stopOpacity=".5" /><stop offset="1" stopColor="#2f7bff" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* floor glow + road */}
        <ellipse cx="450" cy="350" rx="400" ry="38" fill="url(#floor)" />
        <line x1="20" y1="372" x2="880" y2="372" stroke="#22d3ee" strokeOpacity=".35" strokeWidth="2" className="road" />

        {/* headlight beam */}
        <path className="beam" d="M800 262 L900 215 L900 330 Z" fill="url(#beamg)" />

        {/* body */}
        <path
          d="M70 300 C64 270 78 252 118 246 L250 226 C300 170 372 138 470 138 C560 138 626 160 672 206 L742 226 C790 236 818 252 826 280 C830 296 826 306 814 312 L82 312 C74 312 71 308 70 300 Z"
          fill="url(#body)" stroke="url(#rim)" strokeWidth="2.5"
        />
        {/* roofline accent */}
        <path d="M250 226 C300 170 372 138 470 138 C560 138 626 160 672 206" fill="none" stroke="#7fe9ff" strokeOpacity=".7" strokeWidth="2" />
        {/* windows */}
        <path d="M292 218 C328 176 384 156 462 156 L470 218 Z" fill="url(#glass)" stroke="#22d3ee" strokeOpacity=".5" />
        <path d="M486 156 C552 158 610 176 648 216 L486 218 Z" fill="url(#glass)" stroke="#22d3ee" strokeOpacity=".5" />
        {/* body lines */}
        <path d="M120 270 C300 258 560 256 780 270" fill="none" stroke="#22d3ee" strokeOpacity=".35" strokeWidth="1.5" />
        <line x1="470" y1="218" x2="476" y2="296" stroke="#22d3ee" strokeOpacity=".3" />
        {/* lights */}
        <path d="M786 252 L822 262 C826 266 826 270 820 272 L792 270 Z" fill="#e8fdff" />
        <path d="M72 268 L96 262 L98 276 L74 282 Z" fill="#ff4d6d" fillOpacity=".9" />
        {/* wheel arches */}
        <circle cx="218" cy="314" r="62" fill="#060912" />
        <circle cx="690" cy="314" r="62" fill="#060912" />
        {/* wheels */}
        {[218, 690].map((cx) => (
          <g key={cx}>
            <circle cx={cx} cy="314" r="50" fill="#0b1226" stroke="#1f2f55" strokeWidth="4" />
            <circle cx={cx} cy="314" r="34" fill="none" stroke="url(#rim)" strokeWidth="3" />
            {[0, 60, 120, 180, 240, 300].map((a) => (
              <line key={a} x1={cx} y1="314" x2={cx + 32 * Math.cos((a * Math.PI) / 180)} y2={314 + 32 * Math.sin((a * Math.PI) / 180)} stroke="#22d3ee" strokeOpacity=".8" strokeWidth="3" strokeLinecap="round" />
            ))}
            <circle cx={cx} cy="314" r="7" fill="#22d3ee" />
          </g>
        ))}
      </svg>
    </div>
  );
}
