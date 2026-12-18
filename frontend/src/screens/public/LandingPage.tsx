import React, { useEffect, useState } from 'react';
import { useBuildOS } from '../../context/BuildOSContext';
import { IMAGES } from '../../data/mockData';
import {
  CinematicHeroVisual,
  HeroDisciplineId,
} from '../../components/CinematicHeroVisual';
import { ImageWithFallback } from '../../components/ImageWithFallback';
import { PublicFooter, PublicHeader } from '../../components/PublicChrome';
import { ScrollReveal } from '../../components/ScrollReveal';

const HERO_DISCIPLINES: Array<{ id: HeroDisciplineId; label: string }> = [
  { id: 'architecture', label: 'Architecture' },
  { id: 'structure', label: 'Structure' },
  { id: 'mep', label: 'MEP' },
  { id: '3d-model', label: '3D Model' },
];

const ArchitecturalPlate: React.FC<{
  src: string;
  alt: string;
  fallbackLabel: string;
  plateCode: string;
  plateSpec: string;
  heightClass?: string;
  darkFrame?: boolean;
}> = ({
  src,
  alt,
  fallbackLabel,
  plateCode,
  plateSpec,
  heightClass = 'h-[400px]',
  darkFrame = false,
}) => (
  <div
    data-parallax-frame
    className={`group relative border p-gutter-sm rounded-xs overflow-hidden transition-colors duration-300 ${
      darkFrame
        ? 'border-navy-20 bg-navy-10 hover:border-muted-bronze/70'
        : 'border-light-outline-variant/75 bg-light-surface-container-lowest hover:border-muted-bronze/70'
    }`}
  >
    {/* Bronze Architectural Corner Registration Marks (appear quietly on hover) */}
    <span
      aria-hidden="true"
      className="pointer-events-none absolute top-2 left-2 z-10 w-3.5 h-3.5 border-t border-l border-muted-bronze opacity-0 group-hover:opacity-100 transition-opacity duration-300"
    />
    <span
      aria-hidden="true"
      className="pointer-events-none absolute top-2 right-2 z-10 w-3.5 h-3.5 border-t border-r border-muted-bronze opacity-0 group-hover:opacity-100 transition-opacity duration-300"
    />
    <span
      aria-hidden="true"
      className="pointer-events-none absolute bottom-2 left-2 z-10 w-3.5 h-3.5 border-b border-l border-muted-bronze opacity-0 group-hover:opacity-100 transition-opacity duration-300"
    />
    <span
      aria-hidden="true"
      className="pointer-events-none absolute bottom-2 right-2 z-10 w-3.5 h-3.5 border-b border-r border-muted-bronze opacity-0 group-hover:opacity-100 transition-opacity duration-300"
    />

    <div className={`relative overflow-hidden ${heightClass}`}>
      <ImageWithFallback
        src={src}
        alt={alt}
        className="w-full h-full object-cover arch-parallax-img"
        fallbackLabel={fallbackLabel}
      />

      {/* Hover Technical Plate Stamp */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-3 left-3 right-3 flex items-center justify-between px-2.5 py-1.5 bg-deep-navy/85 backdrop-blur-xs border border-warm-ivory/20 rounded-xs opacity-0 translate-y-1.5 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-300"
      >
        <span className="font-mono text-[10px] tracking-wider uppercase text-bronze-80">
          {plateCode}
        </span>
        <span className="font-mono text-[10px] tracking-wider uppercase text-warm-ivory/90">
          {plateSpec}
        </span>
      </div>
    </div>
  </div>
);

export const LandingPage: React.FC = () => {
  const { navigate } = useBuildOS();
  const [focusDiscipline, setFocusDiscipline] = useState<HeroDisciplineId | null>(null);

  // Smooth scroll-linked parallax inside architectural plates
  useEffect(() => {
    if (
      typeof window === 'undefined' ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    let rafId = 0;

    const updateParallax = () => {
      rafId = 0;
      const vh = window.innerHeight || 900;
      const frames = document.querySelectorAll<HTMLElement>('[data-parallax-frame]');
      frames.forEach((frame) => {
        const rect = frame.getBoundingClientRect();
        if (rect.bottom < -120 || rect.top > vh + 120) return;
        const centerProgress = (rect.top + rect.height / 2 - vh / 2) / vh;
        const offsetPx = Math.max(-16, Math.min(16, centerProgress * -18));
        const img = frame.querySelector<HTMLElement>('.arch-parallax-img');
        if (img) {
          img.style.setProperty('--parallax-y', `${offsetPx.toFixed(2)}px`);
        }
      });
    };

    const onScroll = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(updateParallax);
      }
    };

    updateParallax();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface">
      <PublicHeader transparentOverHero activeNav="landing" />

      <main className="flex-1">
        {/* 2. Full-Screen Cinematic Architectural Hero */}
        <section
          id="hero"
          className="relative bg-light-primary text-white min-h-screen flex items-end overflow-hidden"
        >
          <CinematicHeroVisual focusDiscipline={focusDiscipline} />

          <div className="relative z-20 w-full max-w-[1360px] mx-auto px-gutter-lg lg:px-page-margin pt-32 pb-section">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-end">
              <div className="lg:col-span-9 flex flex-col gap-gutter-md">
                <div className="flex items-center gap-gutter-sm hero-stagger-1">
                  <span className="w-6 h-px bg-muted-bronze shrink-0" aria-hidden="true" />
                  <span className="font-label text-label-md uppercase text-bronze-80">
                    COLLABORATIVE BUILDING DESIGN PLATFORM
                  </span>
                </div>
                <h1 className="font-display font-medium tracking-tight text-display-lg-mobile lg:text-display-lg text-white text-balance hero-stagger-2">
                  Designing Buildings. Connecting Possibilities.
                </h1>
                <p className="font-body text-body-lg text-warm-ivory/90 max-w-prose text-pretty hero-stagger-3">
                  BuildOS connects architectural design, engineering intelligence, and construction
                  management in one platform.
                </p>
                <div className="flex flex-wrap items-center gap-gutter-md pt-gutter-sm hero-stagger-4">
                  <button
                    type="button"
                    onClick={() => navigate('dashboard')}
                    className="inline-flex items-center justify-center px-gutter-lg py-gutter-sm bg-light-secondary text-light-on-secondary rounded-sm border border-light-secondary hover:bg-bronze-80 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white transition-colors duration-state-change cursor-pointer"
                  >
                    <span className="font-label text-label-lg uppercase">Explore BuildOS</span>
                  </button>
                  <a
                    href="#platform"
                    className="group/btn inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-sm bg-transparent text-white rounded-sm border border-warm-ivory/35 hover:border-bronze-80 hover:bg-navy-10/40 transition-colors duration-state-change"
                  >
                    <span className="font-label text-label-lg uppercase">Discover the Platform</span>
                    <span
                      className="material-symbols-outlined text-[18px] transition-transform duration-300 group-hover/btn:translate-y-0.5"
                      aria-hidden="true"
                    >
                      arrow_downward
                    </span>
                  </a>
                </div>
              </div>

              {/* Interactive Hero Discipline Preview Trigger */}
              <div className="lg:col-span-3 border-t lg:border-t-0 lg:border-l border-warm-ivory/25 pt-gutter-md lg:pt-0 lg:pl-gutter-lg flex flex-col gap-gutter-xs hero-stagger-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-mono-sm text-bronze-80 uppercase tabular-nums">
                    SOLSTICE RIDGE VILLA
                  </span>
                  <span className="font-mono text-[10px] uppercase text-warm-ivory/55">
                    INSPECT LAYER
                  </span>
                </div>
                <div
                  className="flex flex-wrap items-center gap-x-2 gap-y-1 font-body text-body-sm text-warm-ivory/85"
                  onMouseLeave={() => setFocusDiscipline(null)}
                >
                  {HERO_DISCIPLINES.map((disc, idx) => {
                    const active = focusDiscipline === disc.id;
                    return (
                      <React.Fragment key={disc.id}>
                        <button
                          type="button"
                          onMouseEnter={() => setFocusDiscipline(disc.id)}
                          onFocus={() => setFocusDiscipline(disc.id)}
                          onBlur={() => setFocusDiscipline(null)}
                          onClick={() =>
                            setFocusDiscipline((prev) => (prev === disc.id ? null : disc.id))
                          }
                          className={`transition-colors duration-200 cursor-pointer border-b ${
                            active
                              ? 'text-bronze-80 border-muted-bronze'
                              : 'text-warm-ivory/85 border-transparent hover:text-white hover:border-warm-ivory/40'
                          }`}
                        >
                          {disc.label}
                        </button>
                        {idx < HERO_DISCIPLINES.length - 1 && (
                          <span aria-hidden="true" className="text-warm-ivory/40">
                            ·
                          </span>
                        )}
                      </React.Fragment>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 3. Editorial Introduction (Split Layout) */}
        <section
          id="introduction"
          className="bg-light-surface py-section border-b border-light-outline-variant/80"
        >
          <div className="max-w-[1360px] mx-auto px-gutter-lg lg:px-page-margin">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-center">
              <ScrollReveal variant="cascade" className="lg:col-span-5 flex flex-col gap-gutter-md">
                <div className="flex items-center gap-gutter-sm reveal-item reveal-delay-1">
                  <span className="w-5 h-px bg-bronze-40 shrink-0" aria-hidden="true" />
                  <span className="font-label text-label-md uppercase text-bronze-40">
                    ONE SHARED BUILDING MODEL
                  </span>
                </div>
                <h2 className="font-headline font-medium tracking-tight text-headline-lg-mobile lg:text-headline-lg text-light-on-surface text-balance reveal-item reveal-delay-2">
                  A New Perspective on Building Design.
                </h2>
                <div className="w-8 h-px bg-muted-bronze/60 reveal-rule reveal-delay-3" />
                <p className="font-body text-body-lg text-light-on-surface-variant text-pretty reveal-item reveal-delay-4">
                  Every great structure relies on dozens of specialists working in harmony. Yet
                  traditional workflows isolate architects, structural engineers, MEP teams, and
                  property owners inside disconnected files.
                </p>
                <p className="font-body text-body-md text-light-on-surface-variant text-pretty reveal-item reveal-delay-5">
                  BUILDOS unifies every discipline around one authoritative building model—so
                  spatial decisions, structural calculations, and client approvals move forward
                  together without translation loss.
                </p>
              </ScrollReveal>

              <ScrollReveal variant="image" delayMs={100} className="lg:col-span-7">
                <ArchitecturalPlate
                  src={IMAGES.studio_coordination}
                  alt="Architectural studio workspace with stone material samples and building elevation drawings"
                  fallbackLabel="ARCHITECTURAL STUDIO COORDINATION"
                  plateCode="PLATE 00 · MONOLITHIC SCHEMA"
                  plateSpec="CANONICAL BIM · SINGLE SOURCE"
                  heightClass="h-[460px]"
                />
              </ScrollReveal>
            </div>
          </div>
        </section>

        {/* 4. Platform Showcase (5 Alternating Image-and-Text Sections) */}
        <section
          id="platform"
          className="bg-light-surface-container-low py-section border-b border-light-outline-variant/80"
        >
          <div className="max-w-[1360px] mx-auto px-gutter-lg lg:px-page-margin flex flex-col gap-section">
            <ScrollReveal className="flex flex-col gap-gutter-xs max-w-2xl">
              <div className="flex items-center gap-gutter-sm">
                <span className="w-5 h-px bg-bronze-40 shrink-0" aria-hidden="true" />
                <span className="font-label text-label-md uppercase text-bronze-40">
                  THE BUILDOS PLATFORM
                </span>
              </div>
              <h2 className="font-headline font-medium tracking-tight text-headline-lg-mobile lg:text-headline-lg text-light-on-surface">
                Crafted for Every Phase of Architecture &amp; Engineering
              </h2>
            </ScrollReveal>

            {/* Feature 1 */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-center">
              <ScrollReveal variant="image" className="lg:col-span-7">
                <ArchitecturalPlate
                  src={IMAGES.feature_2d_studio}
                  alt="High-precision 2D architectural floor plans and elevation drafting"
                  fallbackLabel="01 · 2D DESIGN STUDIO"
                  plateCode="PLATE 01 · ORTHOGRAPHIC DRAFTING"
                  plateSpec="SCALE 1:50 · LIVE-LINKED"
                />
              </ScrollReveal>
              <ScrollReveal variant="cascade" className="lg:col-span-5 flex flex-col gap-gutter-md">
                <span className="font-mono text-mono-sm text-bronze-40 uppercase reveal-item reveal-delay-1">
                  01 · DRAFTING &amp; DOCUMENTATION
                </span>
                <h3 className="font-headline font-medium tracking-tight text-headline-md text-light-on-surface reveal-item reveal-delay-2">
                  Intelligent 2D Design Studio
                </h3>
                <div className="w-8 h-px bg-muted-bronze/60 reveal-rule reveal-delay-3" />
                <p className="font-body text-body-md text-light-on-surface-variant text-pretty reveal-item reveal-delay-4">
                  Draft architectural floor plans, reflected ceiling layouts, and construction
                  sections with millimeter accuracy. Every line weight, gridline datum, and
                  dimension string remains live-linked to the master 3D building assembly.
                </p>
                <div className="reveal-item reveal-delay-5">
                  <button
                    type="button"
                    onClick={() => navigate('studio-2d')}
                    className="group/link arch-link font-label text-label-md uppercase text-bronze-40 hover:text-deep-navy transition-colors cursor-pointer"
                  >
                    <span>Open 2D Studio</span>
                    <span className="material-symbols-outlined text-[16px] transition-transform duration-300 group-hover/link:translate-x-1">
                      arrow_forward
                    </span>
                  </button>
                </div>
              </ScrollReveal>
            </div>

            {/* Feature 2 */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-center">
              <ScrollReveal variant="cascade" className="lg:col-span-5 order-2 lg:order-1 flex flex-col gap-gutter-md">
                <span className="font-mono text-mono-sm text-bronze-40 uppercase reveal-item reveal-delay-1">
                  02 · SPATIAL COORDINATION
                </span>
                <h3 className="font-headline font-medium tracking-tight text-headline-md text-light-on-surface reveal-item reveal-delay-2">
                  Immersive 3D Building Workspace
                </h3>
                <div className="w-8 h-px bg-muted-bronze/60 reveal-rule reveal-delay-3" />
                <p className="font-body text-body-md text-light-on-surface-variant text-pretty reveal-item reveal-delay-4">
                  Slice through structural steel frames, concealed MEP ductwork, and travertine
                  facade assemblies in real time. Inspect clearances, sun angles, and material
                  junctions from any elevation before ground is broken.
                </p>
                <div className="reveal-item reveal-delay-5">
                  <button
                    type="button"
                    onClick={() => navigate('workspace-3d')}
                    className="group/link arch-link font-label text-label-md uppercase text-bronze-40 hover:text-deep-navy transition-colors cursor-pointer"
                  >
                    <span>Launch 3D Workspace</span>
                    <span className="material-symbols-outlined text-[16px] transition-transform duration-300 group-hover/link:translate-x-1">
                      arrow_forward
                    </span>
                  </button>
                </div>
              </ScrollReveal>
              <ScrollReveal variant="image" className="lg:col-span-7 order-1 lg:order-2">
                <ArchitecturalPlate
                  src={IMAGES.bim_3d_cutaway}
                  alt="3D BIM cutaway workspace showing structural steel and MEP systems"
                  fallbackLabel="02 · 3D BIM WORKSPACE"
                  plateCode="PLATE 02 · SPATIAL SECTION"
                  plateSpec="LOD 400 · REAL-TIME CUTAWAY"
                  darkFrame
                />
              </ScrollReveal>
            </div>

            {/* Feature 3 */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-center">
              <ScrollReveal variant="image" className="lg:col-span-7">
                <ArchitecturalPlate
                  src={IMAGES.portfolio_interior}
                  alt="Coordinated luxury architectural interior with timber ceiling and bronze mullions"
                  fallbackLabel="03 · CONNECTED TEAMS"
                  plateCode="PLATE 03 · DISCIPLINE SYNC"
                  plateSpec="6 DISCIPLINES · ZERO LOSS"
                />
              </ScrollReveal>
              <ScrollReveal variant="cascade" className="lg:col-span-5 flex flex-col gap-gutter-md">
                <span className="font-mono text-mono-sm text-bronze-40 uppercase reveal-item reveal-delay-1">
                  03 · MULTI-DISCIPLINE SYNC
                </span>
                <h3 className="font-headline font-medium tracking-tight text-headline-md text-light-on-surface reveal-item reveal-delay-2">
                  Connected Engineering Teams
                </h3>
                <div className="w-8 h-px bg-muted-bronze/60 reveal-rule reveal-delay-3" />
                <p className="font-body text-body-md text-light-on-surface-variant text-pretty reveal-item reveal-delay-4">
                  Structural, electrical, plumbing, and interior design teams work inside dedicated
                  discipline layers over the same shared model—resolving beam penetrations and
                  luminaire recesses in hours instead of weeks.
                </p>
                <div className="reveal-item reveal-delay-5">
                  <button
                    type="button"
                    onClick={() => navigate('application-workspace')}
                    className="group/link arch-link font-label text-label-md uppercase text-bronze-40 hover:text-deep-navy transition-colors cursor-pointer"
                  >
                    <span>Inspect Coordination Model</span>
                    <span className="material-symbols-outlined text-[16px] transition-transform duration-300 group-hover/link:translate-x-1">
                      arrow_forward
                    </span>
                  </button>
                </div>
              </ScrollReveal>
            </div>

            {/* Feature 4 */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-center">
              <ScrollReveal variant="cascade" className="lg:col-span-5 order-2 lg:order-1 flex flex-col gap-gutter-md">
                <span className="font-mono text-mono-sm text-bronze-40 uppercase reveal-item reveal-delay-1">
                  04 · AUTOMATED INTELLIGENCE
                </span>
                <h3 className="font-headline font-medium tracking-tight text-headline-md text-light-on-surface reveal-item reveal-delay-2">
                  AI Building Assistant
                </h3>
                <div className="w-8 h-px bg-muted-bronze/60 reveal-rule reveal-delay-3" />
                <p className="font-body text-body-md text-light-on-surface-variant text-pretty reveal-item reveal-delay-4">
                  Continuously verify municipal code setbacks, structural load paths, and clash
                  clearances as you design. Receive quiet, actionable engineering recommendations
                  grounded in your project&apos;s exact specifications.
                </p>
                <div className="reveal-item reveal-delay-5">
                  <button
                    type="button"
                    onClick={() => navigate('drawing-import')}
                    className="group/link arch-link font-label text-label-md uppercase text-bronze-40 hover:text-deep-navy transition-colors cursor-pointer"
                  >
                    <span>Try Blueprint Recognition</span>
                    <span className="material-symbols-outlined text-[16px] transition-transform duration-300 group-hover/link:translate-x-1">
                      arrow_forward
                    </span>
                  </button>
                </div>
              </ScrollReveal>
              <ScrollReveal variant="image" className="lg:col-span-7 order-1 lg:order-2">
                <ArchitecturalPlate
                  src={IMAGES.feature_ai_assistant}
                  alt="Architectural tablet displaying automated structural and code compliance checks"
                  fallbackLabel="04 · AI BUILDING ASSISTANT"
                  plateCode="PLATE 04 · COMPLIANCE ENGINE"
                  plateSpec="CODE & CLASH VERIFIED"
                />
              </ScrollReveal>
            </div>

            {/* Feature 5 */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-center">
              <ScrollReveal variant="image" className="lg:col-span-7">
                <ArchitecturalPlate
                  src={IMAGES.feature_project_mgmt}
                  alt="Modern concrete and glass residence under construction with field coordination"
                  fallbackLabel="05 · PROJECT DELIVERY"
                  plateCode="PLATE 05 · SITE GOVERNANCE"
                  plateSpec="ISO 19650 · APPROVED TRUTH"
                />
              </ScrollReveal>
              <ScrollReveal variant="cascade" className="lg:col-span-5 flex flex-col gap-gutter-md">
                <span className="font-mono text-mono-sm text-bronze-40 uppercase reveal-item reveal-delay-1">
                  05 · FIELD TO HANDOVER
                </span>
                <h3 className="font-headline font-medium tracking-tight text-headline-md text-light-on-surface reveal-item reveal-delay-2">
                  Unified Project Management
                </h3>
                <div className="w-8 h-px bg-muted-bronze/60 reveal-rule reveal-delay-3" />
                <p className="font-body text-body-md text-light-on-surface-variant text-pretty reveal-item reveal-delay-4">
                  Track revision sets, RFIs, material schedules, and site milestone sign-offs in
                  one structured ledger. Construction superintendents and clients always see the
                  current approved truth.
                </p>
                <div className="reveal-item reveal-delay-5">
                  <button
                    type="button"
                    onClick={() => navigate('dashboard')}
                    className="group/link arch-link font-label text-label-md uppercase text-bronze-40 hover:text-deep-navy transition-colors cursor-pointer"
                  >
                    <span>Open Studio Dashboard</span>
                    <span className="material-symbols-outlined text-[16px] transition-transform duration-300 group-hover/link:translate-x-1">
                      arrow_forward
                    </span>
                  </button>
                </div>
              </ScrollReveal>
            </div>
          </div>
        </section>

        {/* 5. How It Works */}
        <section
          id="how-it-works"
          className="bg-light-primary text-light-on-primary py-section border-b border-navy-20"
        >
          <div className="max-w-[1360px] mx-auto px-gutter-lg lg:px-page-margin flex flex-col gap-gutter-xl">
            <ScrollReveal className="flex flex-col md:flex-row md:items-end justify-between gap-gutter-md border-b border-navy-20 pb-gutter-lg">
              <div className="flex flex-col gap-gutter-xs">
                <div className="flex items-center gap-gutter-sm">
                  <span className="w-5 h-px bg-muted-bronze shrink-0" aria-hidden="true" />
                  <span className="font-label text-label-md uppercase text-bronze-80">
                    WORKFLOW ARCHITECTURE
                  </span>
                </div>
                <h2 className="font-headline font-medium tracking-tight text-headline-lg-mobile lg:text-headline-lg text-white">
                  How BUILDOS Works
                </h2>
              </div>
              <p className="font-body text-body-md text-warm-ivory/85 max-w-md text-pretty">
                A disciplined five-stage journey from initial site survey to final architectural
                handover.
              </p>
            </ScrollReveal>

            <div className="grid grid-cols-1 md:grid-cols-5 gap-gutter-lg">
              {[
                {
                  step: 'STEP 01',
                  title: 'Create your project',
                  desc: 'Establish site topography, survey coordinates, and project brief inside a unified workspace.',
                },
                {
                  step: 'STEP 02',
                  title: 'Design your building',
                  desc: 'Compose massing, 2D floor plans, and 3D spatial volumes simultaneously in one model.',
                },
                {
                  step: 'STEP 03',
                  title: 'Connect engineering disciplines',
                  desc: 'Invite structural, electrical, plumbing, and interior teams into synchronized layers.',
                },
                {
                  step: 'STEP 04',
                  title: 'Collaborate and review',
                  desc: 'Resolve automated clash detections, annotate sections, and verify tolerances together.',
                },
                {
                  step: 'STEP 05',
                  title: 'Present and approve',
                  desc: 'Deliver immersive architectural walkthroughs and lock construction-ready revision sets.',
                },
              ].map((item, idx) => (
                <ScrollReveal
                  key={item.step}
                  delayMs={idx * 105}
                  className="group relative pt-gutter-lg flex flex-col gap-gutter-sm"
                >
                  <div
                    className={`absolute top-0 left-0 right-0 h-px timeline-rule transition-colors duration-state-change ${
                      idx === 0
                        ? 'bg-muted-bronze'
                        : 'bg-navy-20 group-hover:bg-muted-bronze'
                    }`}
                  />
                  <span className="font-mono text-mono-md text-bronze-80 tabular-nums">
                    {item.step}
                  </span>
                  <h3 className="font-headline font-medium tracking-tight text-headline-sm text-white">
                    {item.title}
                  </h3>
                  <p className="font-body text-body-sm text-warm-ivory/85">{item.desc}</p>
                </ScrollReveal>
              ))}
            </div>
          </div>
        </section>

        {/* 6. Architectural Showcase */}
        <section
          id="showcase"
          className="bg-light-surface py-section border-b border-light-outline-variant/80"
        >
          <div className="max-w-[1360px] mx-auto px-gutter-lg lg:px-page-margin flex flex-col gap-gutter-xl">
            <ScrollReveal className="flex flex-col md:flex-row md:items-end justify-between gap-gutter-md">
              <div className="flex flex-col gap-gutter-xs">
                <div className="flex items-center gap-gutter-sm">
                  <span className="w-5 h-px bg-bronze-40 shrink-0" aria-hidden="true" />
                  <span className="font-label text-label-md uppercase text-bronze-40">
                    ARCHITECTURAL SHOWCASE
                  </span>
                </div>
                <h2 className="font-headline font-medium tracking-tight text-headline-lg-mobile lg:text-headline-lg text-light-on-surface">
                  Residential &amp; Commercial Commissions
                </h2>
              </div>
              <span className="font-mono text-mono-sm text-light-outline uppercase tabular-nums">
                CURATED PORTFOLIO · 2026
              </span>
            </ScrollReveal>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-stretch">
              <ScrollReveal variant="image" className="lg:col-span-12">
                <article
                  data-parallax-frame
                  onClick={() => navigate('application-workspace')}
                  className="group relative cursor-pointer bg-light-surface-container-lowest border border-light-outline-variant/75 hover:border-muted-bronze rounded-xs overflow-hidden grid grid-cols-1 lg:grid-cols-12 transition-all duration-300 hover:shadow-md"
                >
                  <div className="lg:col-span-7 h-80 lg:h-[420px] bg-light-primary overflow-hidden relative">
                    <ImageWithFallback
                      src={IMAGES.showcase_commercial_atrium}
                      alt="Contemporary commercial glass and travertine cultural atrium at twilight"
                      className="w-full h-full object-cover arch-parallax-img"
                      fallbackLabel="LIMMAT CULTURAL ATRIUM"
                    />
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute top-3 left-3 px-2 py-0.5 bg-deep-navy/85 border border-warm-ivory/20 font-mono text-[10px] uppercase text-bronze-80 opacity-0 group-hover:opacity-100 transition-opacity duration-300"
                    >
                      COMMISSION 01 · ZURICH
                    </span>
                  </div>
                  <div className="lg:col-span-5 p-gutter-xl flex flex-col justify-between gap-gutter-md">
                    <div className="flex flex-col gap-gutter-sm">
                      <div className="flex items-center justify-between">
                        <span className="font-label text-label-sm uppercase text-bronze-40">
                          COMMERCIAL · ZURICH
                        </span>
                        <span className="font-mono text-mono-sm text-light-outline tabular-nums">
                          48,200 SQ FT
                        </span>
                      </div>
                      <h3 className="font-headline font-medium tracking-tight text-headline-md text-light-on-surface group-hover:text-deep-navy transition-colors">
                        Limmat Cultural &amp; Civic Atrium
                      </h3>
                      <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
                        A triple-height bronze curtain wall and travertine colonnade coordinated
                        across 14 engineering consultants with zero field change orders.
                      </p>
                    </div>
                    <div className="pt-gutter-md border-t border-light-outline-variant/70 flex items-center justify-between">
                      <span className="font-mono text-mono-sm text-light-on-surface tabular-nums">
                        REV 11.0 · CONSTRUCTION COMPLETE
                      </span>
                      <span className="material-symbols-outlined text-[18px] text-light-on-surface transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                        arrow_outward
                      </span>
                    </div>
                  </div>
                </article>
              </ScrollReveal>

              <ScrollReveal variant="image" delayMs={80} className="lg:col-span-6">
                <article
                  data-parallax-frame
                  onClick={() => navigate('workspace-3d')}
                  className="group relative cursor-pointer h-full bg-light-surface-container-lowest border border-light-outline-variant/75 hover:border-muted-bronze rounded-xs overflow-hidden flex flex-col transition-all duration-300 hover:shadow-md"
                >
                  <div className="h-72 bg-light-primary overflow-hidden relative">
                    <ImageWithFallback
                      src={IMAGES.portfolio_pavilion}
                      alt="Travertine and bronze residential courtyard pavilion at golden hour"
                      className="w-full h-full object-cover arch-parallax-img"
                      fallbackLabel="SILVERLEAF PAVILION"
                    />
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute top-3 left-3 px-2 py-0.5 bg-deep-navy/85 border border-warm-ivory/20 font-mono text-[10px] uppercase text-bronze-80 opacity-0 group-hover:opacity-100 transition-opacity duration-300"
                    >
                      COMMISSION 02 · PARADISE VALLEY
                    </span>
                  </div>
                  <div className="p-gutter-xl flex-1 flex flex-col justify-between gap-gutter-md">
                    <div className="flex flex-col gap-gutter-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-label text-label-sm uppercase text-bronze-40">
                          RESIDENTIAL · PARADISE VALLEY
                        </span>
                        <span className="font-mono text-mono-sm text-light-outline tabular-nums">
                          11,400 SQ FT
                        </span>
                      </div>
                      <h3 className="font-headline font-medium tracking-tight text-headline-sm text-light-on-surface">
                        Silverleaf Travertine Courtyard
                      </h3>
                      <p className="font-body text-body-md text-light-on-surface-variant">
                        Cantilevered steel roof planes and infinity-edge hydraulics modeled in one
                        shared workspace.
                      </p>
                    </div>
                    <div className="pt-gutter-md border-t border-light-outline-variant/70 flex items-center justify-between">
                      <span className="font-mono text-mono-sm text-light-on-surface tabular-nums">
                        0 OPEN CLASHES
                      </span>
                      <span className="material-symbols-outlined text-[18px] text-light-on-surface transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                        arrow_outward
                      </span>
                    </div>
                  </div>
                </article>
              </ScrollReveal>

              <ScrollReveal variant="image" delayMs={180} className="lg:col-span-6">
                <article
                  data-parallax-frame
                  onClick={() => navigate('studio-2d')}
                  className="group relative cursor-pointer h-full bg-light-surface-container-lowest border border-light-outline-variant/75 hover:border-muted-bronze rounded-xs overflow-hidden flex flex-col transition-all duration-300 hover:shadow-md"
                >
                  <div className="h-72 bg-light-primary overflow-hidden relative">
                    <ImageWithFallback
                      src={IMAGES.portfolio_interior}
                      alt="Minimalist limestone fireplace and panoramic mountain residence interior"
                      className="w-full h-full object-cover arch-parallax-img"
                      fallbackLabel="RED MOUNTAIN RESIDENCE"
                    />
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute top-3 left-3 px-2 py-0.5 bg-deep-navy/85 border border-warm-ivory/20 font-mono text-[10px] uppercase text-bronze-80 opacity-0 group-hover:opacity-100 transition-opacity duration-300"
                    >
                      COMMISSION 03 · ASPEN
                    </span>
                  </div>
                  <div className="p-gutter-xl flex-1 flex flex-col justify-between gap-gutter-md">
                    <div className="flex flex-col gap-gutter-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-label text-label-sm uppercase text-bronze-40">
                          RESIDENTIAL · ASPEN
                        </span>
                        <span className="font-mono text-mono-sm text-light-outline tabular-nums">
                          9,650 SQ FT
                        </span>
                      </div>
                      <h3 className="font-headline font-medium tracking-tight text-headline-sm text-light-on-surface">
                        Red Mountain Limestone Residence
                      </h3>
                      <p className="font-body text-body-md text-light-on-surface-variant">
                        Acoustic timber ceilings, radiant snow-melt, and honed stone millwork unified
                        from schematic to site.
                      </p>
                    </div>
                    <div className="pt-gutter-md border-t border-light-outline-variant/70 flex items-center justify-between">
                      <span className="font-mono text-mono-sm text-light-on-surface tabular-nums">
                        100% MILLWORK SIGN-OFF
                      </span>
                      <span className="material-symbols-outlined text-[18px] text-light-on-surface transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                        arrow_outward
                      </span>
                    </div>
                  </div>
                </article>
              </ScrollReveal>
            </div>
          </div>
        </section>

        {/* 7. Final Editorial CTA */}
        <section id="start-project" className="bg-light-surface-variant py-section">
          <ScrollReveal
            variant="cascade"
            className="max-w-[960px] mx-auto px-gutter-lg text-center flex flex-col items-center gap-gutter-lg"
          >
            <div className="flex items-center gap-gutter-sm reveal-item reveal-delay-1">
              <span className="w-5 h-px bg-bronze-30 shrink-0" aria-hidden="true" />
              <span className="font-label text-label-md uppercase text-bronze-30">
                BEGIN WITH CLARITY
              </span>
              <span className="w-5 h-px bg-bronze-30 shrink-0" aria-hidden="true" />
            </div>
            <h2 className="font-display font-medium tracking-tight text-display-md-mobile lg:text-display-md text-light-on-surface text-balance reveal-item reveal-delay-2">
              Every Great Building Begins With a Shared Vision.
            </h2>
            <p className="font-body text-body-lg text-light-on-surface-variant max-w-xl text-pretty reveal-item reveal-delay-3">
              Unite your architectural studio, engineering consultants, and clients inside one calm,
              authoritative building workspace.
            </p>
            <div className="reveal-item reveal-delay-4">
              <button
                type="button"
                onClick={() => navigate('create-project')}
                className="inline-flex items-center justify-center px-gutter-xl py-gutter-md bg-light-primary text-light-on-primary rounded-sm border border-light-primary hover:bg-navy-20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-muted-bronze transition-colors duration-state-change cursor-pointer"
              >
                <span className="font-label text-label-lg uppercase">Start Your Project</span>
              </button>
            </div>
          </ScrollReveal>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
};
