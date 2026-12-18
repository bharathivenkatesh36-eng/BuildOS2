import React, { useEffect, useRef, useState } from 'react';
import { IMAGES } from '../data/mockData';
import { ImageWithFallback } from './ImageWithFallback';

interface SvgBimCallout {
  id: string;
  label: string;
  anchorX: number;
  anchorY: number;
  elbowX: number;
  elbowY: number;
  boxX: number;
  boxY: number;
  boxWidth: number;
  delayClass: string;
}

const SVG_BIM_CALLOUTS: SvgBimCallout[] = [
  {
    id: '3d-model',
    label: '3D MODEL',
    anchorX: 702,
    anchorY: 280,
    elbowX: 702,
    elbowY: 222,
    boxX: 616,
    boxY: 194,
    boxWidth: 98,
    delayClass: 'hero-bim-label-1',
  },
  {
    id: 'architecture',
    label: 'ARCHITECTURE',
    anchorX: 976,
    anchorY: 280,
    elbowX: 976,
    elbowY: 210,
    boxX: 856,
    boxY: 182,
    boxWidth: 132,
    delayClass: 'hero-bim-label-2',
  },
  {
    id: 'structure',
    label: 'STRUCTURE',
    anchorX: 756,
    anchorY: 438,
    elbowX: 756,
    elbowY: 480,
    boxX: 616,
    boxY: 466,
    boxWidth: 114,
    delayClass: 'hero-bim-label-3',
  },
  {
    id: 'mep',
    label: 'MEP',
    anchorX: 912,
    anchorY: 437,
    elbowX: 912,
    elbowY: 466,
    boxX: 894,
    boxY: 466,
    boxWidth: 74,
    delayClass: 'hero-bim-label-4',
  },
];

export type HeroDisciplineId = '3d-model' | 'architecture' | 'structure' | 'mep';

export const CinematicHeroVisual: React.FC<{
  focusDiscipline?: HeroDisciplineId | null;
}> = ({ focusDiscipline = null }) => {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    const el = rootRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          setPaused(!entry.isIntersecting);
        }
      },
      { threshold: 0.05 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={rootRef}
      data-paused={paused ? 'true' : 'false'}
      data-focus-discipline={focusDiscipline || undefined}
      className="hero-visual-root absolute inset-0 overflow-hidden pointer-events-none select-none hero-villa-entrance"
      aria-hidden="true"
    >
      {/* Synchronized Zoom Frame: keeps villa photo, living scene, blueprint lines & BIM callouts pixel-locked */}
      <div className="absolute inset-0 hero-villa-kenburns">
        <ImageWithFallback
          src={IMAGES.hero_villa_sunset}
          alt="Contemporary coastal cliffside architectural villa at sunset with infinity pool and warm interior light"
          className="w-full h-full object-cover object-center"
          fallbackLabel="SOLSTICE RIDGE VILLA"
        />

        {/* Continuous Living Architectural Presence: infinity pool water shimmer & pavilion figure */}
        <svg
          viewBox="0 0 1600 900"
          preserveAspectRatio="xMidYMid slice"
          className="absolute inset-0 w-full h-full pointer-events-none"
        >
          <defs>
            <clipPath id="pavilionGlassClip">
              <polygon points="702,312 1025,298 1025,436 702,438" />
            </clipPath>
            <clipPath id="infinityPoolClip">
              <polygon points="684,540 828,540 954,734 424,734" />
            </clipPath>
            <radialGradient id="staticPersonCover" cx="50%" cy="50%" r="52%">
              <stop offset="0%" stopColor="#CE8634" stopOpacity="0.9" />
              <stop offset="58%" stopColor="#BF782B" stopOpacity="0.65" />
              <stop offset="100%" stopColor="#B87025" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="pavilionWarmGlow" cx="50%" cy="45%" r="55%">
              <stop offset="0%" stopColor="#FFCE7A" stopOpacity="0.52" />
              <stop offset="100%" stopColor="#FFCE7A" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="poolShimmerGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#EAE4D8" stopOpacity="0" />
              <stop offset="35%" stopColor="#FFEEDF" stopOpacity="0.32" />
              <stop offset="65%" stopColor="#EABF90" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#EAE4D8" stopOpacity="0" />
            </linearGradient>
            <filter id="figureSoftness" x="-25%" y="-15%" width="150%" height="130%">
              <feGaussianBlur stdDeviation="0.55" />
            </filter>
            <filter id="waterSoftness" x="-10%" y="-40%" width="120%" height="180%">
              <feGaussianBlur stdDeviation="1.4" />
            </filter>
          </defs>

          {/* Subtle Twilight Shimmer Across Infinity Pool Surface */}
          <g clipPath="url(#infinityPoolClip)" filter="url(#waterSoftness)">
            <rect
              x="560"
              y="568"
              width="210"
              height="3"
              rx="1.5"
              fill="url(#poolShimmerGrad)"
              className="hero-pool-shimmer"
            />
            <rect
              x="505"
              y="608"
              width="260"
              height="3.5"
              rx="1.5"
              fill="url(#poolShimmerGrad)"
              className="hero-pool-shimmer-alt"
            />
            <rect
              x="470"
              y="654"
              width="310"
              height="4"
              rx="2"
              fill="url(#poolShimmerGrad)"
              className="hero-pool-shimmer"
            />
            <rect
              x="540"
              y="698"
              width="240"
              height="3.5"
              rx="1.5"
              fill="url(#poolShimmerGrad)"
              className="hero-pool-shimmer-alt"
            />
          </g>

          <g clipPath="url(#pavilionGlassClip)">
            {/* Subtle warm interior light breathing */}
            <ellipse
              cx="860"
              cy="370"
              rx="145"
              ry="70"
              fill="url(#pavilionWarmGlow)"
              className="hero-interior-warmth"
            />

            {/* Softly blend the original static silhouette into the warm interior wall */}
            <ellipse cx="924" cy="404" rx="16" ry="34" fill="url(#staticPersonCover)" />

            {/* Articulated Walking Architectural Figure (feet anchored at floor y=435) */}
            <g className="hero-person-path">
              <g className="hero-person-bob" filter="url(#figureSoftness)">
                {/* Soft floor contact shadow & subtle glass floor reflection */}
                <ellipse cx="0" cy="-1" rx="8.5" ry="2.2" fill="#17120D" fillOpacity="0.46" />
                <ellipse cx="0" cy="2" rx="5.5" ry="1.6" fill="#17120D" fillOpacity="0.18" />

                {/* Back leg */}
                <g className="hero-leg-back">
                  <path
                    d="M -1.5 -27 L -3 -13 L -3.5 -1 L 0.5 -1 L 1 -13 L 2 -27 Z"
                    fill="#1C150F"
                    fillOpacity="0.82"
                  />
                </g>

                {/* Front leg */}
                <g className="hero-leg-front">
                  <path
                    d="M -1 -27 L 0 -13 L -1 -1 L 3 -1 L 3.5 -13 L 2.5 -27 Z"
                    fill="#16100B"
                    fillOpacity="0.9"
                  />
                </g>

                {/* Torso & coat silhouette with subtle warm amber rim highlight */}
                <path
                  d="M -4.2 -46 C -4.2 -48.5, 4.4 -48.5, 5 -45.5 L 5.8 -31 L 3.8 -25 L -3.5 -25 L -4.6 -32 Z"
                  fill="#17110C"
                  fillOpacity="0.9"
                />
                <path
                  d="M 4.4 -45.5 L 5.4 -31"
                  stroke="#E5A24E"
                  strokeOpacity="0.45"
                  strokeWidth="0.9"
                  fill="none"
                />

                {/* Swinging arm */}
                <g className="hero-arm-front">
                  <path
                    d="M -0.5 -44 C 1.5 -44, 2.5 -42.5, 2.2 -40 L 3.2 -26 L 0.5 -25.5 L -0.5 -39 Z"
                    fill="#1D1610"
                    fillOpacity="0.86"
                  />
                </g>

                {/* Neck & Head */}
                <rect x="-1.4" y="-50.5" width="2.8" height="3.5" fill="#17110C" fillOpacity="0.88" />
                <ellipse cx="0.6" cy="-53.8" rx="3.5" ry="4.1" fill="#17110C" fillOpacity="0.92" />
              </g>
            </g>

            {/* Curtain wall steel mullions layered IN FRONT of the walking person */}
            <g stroke="#141210" strokeWidth="4.2" strokeOpacity="0.88" strokeLinecap="butt">
              <line x1="756" y1="310" x2="756" y2="438" />
              <line x1="826" y1="308" x2="826" y2="438" />
              <line x1="912" y1="304" x2="912" y2="438" />
              <line x1="976" y1="300" x2="976" y2="438" />
            </g>
          </g>
        </svg>

        {/* Phase 2–3 (2s–6s): Architectural Blueprint SVG Trace & Pixel-Locked BIM Callouts */}
        <svg
          viewBox="0 0 1600 900"
          preserveAspectRatio="xMidYMid slice"
          className="absolute inset-0 w-full h-full hero-blueprint-layer"
        >
          <defs>
            <radialGradient id="heroBlueprintMaskGrad" cx="68%" cy="46%" r="44%">
              <stop offset="0%" stopColor="white" stopOpacity="1" />
              <stop offset="68%" stopColor="white" stopOpacity="0.65" />
              <stop offset="100%" stopColor="white" stopOpacity="0" />
            </radialGradient>
            <mask id="heroBlueprintMask">
              <rect x="0" y="0" width="1600" height="900" fill="url(#heroBlueprintMaskGrad)" />
            </mask>
            <pattern
              id="heroArchGrid"
              width="48"
              height="48"
              patternUnits="userSpaceOnUse"
            >
              <path
                d="M 48 0 L 0 0 0 48"
                fill="none"
                stroke="#EAE4D8"
                strokeOpacity="0.12"
                strokeWidth="0.75"
              />
            </pattern>
          </defs>

          {/* Subtle masked architectural grid strictly over the villa massing */}
          <rect
            x="420"
            y="110"
            width="1180"
            height="680"
            fill="url(#heroArchGrid)"
            mask="url(#heroBlueprintMask)"
          />

          <g mask="url(#heroBlueprintMask)" fill="none" strokeLinecap="square" strokeLinejoin="miter">
            {/* Primary Structural Envelope: Cantilevered Roof, Timber Wing & Concrete Plinth */}
            <path
              d="M 548 280 L 1040 280 L 1415 160 L 1564 212 L 1564 378 L 1415 360 L 1040 405"
              pathLength={1}
              stroke="#EAE4D8"
              strokeOpacity="0.65"
              strokeWidth="1.25"
              vectorEffect="non-scaling-stroke"
              className="hero-blueprint-stroke"
            />

            {/* Cantilevered Roof Soffit & Floor Slab Fascia */}
            <path
              d="M 548 280 L 548 294 L 698 326 L 1040 304 M 548 438 L 1028 436 L 1564 378 M 548 452 L 962 452 L 962 534"
              pathLength={1}
              stroke="#EAE4D8"
              strokeOpacity="0.58"
              strokeWidth="1.15"
              vectorEffect="non-scaling-stroke"
              className="hero-blueprint-stroke"
            />

            {/* Lower Concrete Plinth & Structural Pier */}
            <path
              d="M 748 452 L 748 534 M 1028 436 L 1028 560 L 1415 518 L 1564 494 M 1415 160 L 1415 360"
              pathLength={1}
              stroke="#EAE4D8"
              strokeOpacity="0.5"
              strokeWidth="1.05"
              vectorEffect="non-scaling-stroke"
              className="hero-blueprint-stroke-secondary"
            />

            {/* Infinity Pool Structural Basin & Coping Projection */}
            <path
              d="M 672 532 L 836 532 L 1042 748 L 322 748 L 672 532 M 684 540 L 828 540 L 954 734 L 424 734 L 684 540"
              pathLength={1}
              stroke="#B18B60"
              strokeOpacity="0.68"
              strokeWidth="1.2"
              vectorEffect="non-scaling-stroke"
              className="hero-blueprint-stroke-secondary"
            />

            {/* Curtain Wall Mullions & Glazed Pavilion Bays */}
            <path
              d="M 702 312 L 1025 298 M 702 312 L 702 438 M 756 311 L 756 438 M 826 309 L 826 438 M 912 305 L 912 437 M 976 301 L 976 436 M 566 405 L 702 405"
              pathLength={1}
              stroke="#B18B60"
              strokeOpacity="0.72"
              strokeWidth="1.1"
              vectorEffect="non-scaling-stroke"
              className="hero-blueprint-stroke-secondary"
            />

            {/* Upper & Lower Glazed Openings in Timber/Concrete Wing */}
            <path
              d="M 1090 272 L 1168 250 L 1168 404 L 1090 405 Z M 1452 232 L 1516 244 L 1516 375 L 1452 367 Z M 1130 442 L 1190 436 L 1190 546 L 1130 552 Z"
              pathLength={1}
              stroke="#B18B60"
              strokeOpacity="0.6"
              strokeWidth="1"
              vectorEffect="non-scaling-stroke"
              className="hero-blueprint-stroke-secondary"
            />

            {/* Technical Dimension Datum Lines & Architectural Witness Ticks */}
            <path
              d="M 548 256 L 1040 256 M 548 248 L 548 264 M 1040 248 L 1040 264 M 526 280 L 526 452 M 518 280 L 534 280 M 518 452 L 534 452"
              pathLength={1}
              stroke="#EAE4D8"
              strokeOpacity="0.48"
              strokeWidth="0.95"
              vectorEffect="non-scaling-stroke"
              className="hero-blueprint-stroke-secondary"
            />
          </g>

          {/* Phase 3 (4s–6s): Pixel-Locked BIM Intelligence Callouts anchored directly to structural nodes */}
          <g>
            {SVG_BIM_CALLOUTS.map((item) => {
              const isFocused = focusDiscipline === item.id;
              return (
                <g
                  key={item.id}
                  data-active={focusDiscipline ? (isFocused ? 'true' : 'false') : undefined}
                  className={`hero-bim-label ${item.delayClass}`}
                >
                  {/* Hairline Leader & Structural Anchor Datum */}
                  <line
                    x1={item.anchorX}
                    y1={item.anchorY}
                    x2={item.elbowX}
                    y2={item.elbowY}
                    stroke={isFocused ? '#EABF90' : '#B18B60'}
                    strokeOpacity={isFocused ? '1' : '0.85'}
                    strokeWidth={isFocused ? '1.5' : '1.15'}
                    vectorEffect="non-scaling-stroke"
                  />
                  <rect
                    x={item.anchorX - 2.5}
                    y={item.anchorY - 2.5}
                    width="5"
                    height="5"
                    fill={isFocused ? '#EABF90' : '#B18B60'}
                  />

                  {/* Architectural Callout Plate */}
                  <rect
                    x={item.boxX}
                    y={item.boxY}
                    width={item.boxWidth}
                    height="28"
                    rx="2"
                    fill="#172A35"
                    fillOpacity={isFocused ? '0.95' : '0.84'}
                    stroke={isFocused ? '#B18B60' : '#EAE4D8'}
                    strokeOpacity={isFocused ? '0.85' : '0.32'}
                    strokeWidth="1"
                    vectorEffect="non-scaling-stroke"
                  />
                  <rect
                    x={item.boxX + 10}
                    y={item.boxY + 11.5}
                    width="5"
                    height="5"
                    fill={isFocused ? '#EABF90' : '#B18B60'}
                  />
                  <text
                    x={item.boxX + 21}
                    y={item.boxY + 18}
                    fill="#EAE4D8"
                    fontFamily="var(--font-mono)"
                    fontSize="11.5"
                    letterSpacing="1.2"
                  >
                    {item.label}
                  </text>
                </g>
              );
            })}
          </g>
        </svg>
      </div>

      {/* Contrast Protection Scrims (always keeps left/bottom hero typography sharp & legible) */}
      <div className="absolute inset-0 bg-gradient-to-t from-navy-10 via-deep-navy/55 to-deep-navy/30" />
      <div className="absolute inset-0 bg-gradient-to-r from-navy-10/70 via-deep-navy/25 to-transparent" />
    </div>
  );
};
