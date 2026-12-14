import React from 'react';
import { useBuildOS } from '../../context/BuildOSContext';
import { IMAGES } from '../../data/mockData';
import { ImageWithFallback } from '../../components/ImageWithFallback';
import { PublicFooter, PublicHeader } from '../../components/PublicChrome';

export const LandingPage: React.FC = () => {
  const { navigate } = useBuildOS();

  return (
    <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface">
      <PublicHeader transparentOverHero activeNav="landing" />

      <main className="flex-1">
        {/* 2. Full-Screen Cinematic Hero */}
        <section
          id="hero"
          className="relative bg-light-primary text-white min-h-screen flex items-end overflow-hidden"
        >
          <ImageWithFallback
            src={IMAGES.hero_villa_sunset}
            alt="Contemporary desert architectural villa at sunset with infinity pool and warm interior light"
            className="absolute inset-0 w-full h-full object-cover object-center"
            fallbackLabel="SOLSTICE RIDGE VILLA"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-navy-10 via-deep-navy/60 to-deep-navy/40" />

          <div className="relative z-10 w-full max-w-[1360px] mx-auto px-gutter-lg lg:px-page-margin pt-32 pb-section">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-end">
              <div className="lg:col-span-9 flex flex-col gap-gutter-md">
                <div className="flex items-center gap-gutter-sm">
                  <span className="w-6 h-px bg-muted-bronze shrink-0" aria-hidden="true" />
                  <span className="font-label text-label-md uppercase text-bronze-80">
                    COLLABORATIVE BUILDING DESIGN PLATFORM
                  </span>
                </div>
                <h1 className="font-display font-medium tracking-tight text-display-lg-mobile lg:text-display-lg text-white text-balance">
                  Designing Buildings. Connecting Possibilities.
                </h1>
                <p className="font-body text-body-lg text-warm-ivory/90 max-w-prose text-pretty">
                  One intelligent workspace bringing every building discipline together.
                </p>
                <div className="flex flex-wrap items-center gap-gutter-md pt-gutter-sm">
                  <button
                    type="button"
                    onClick={() => navigate('dashboard')}
                    className="inline-flex items-center justify-center px-gutter-lg py-gutter-sm bg-light-secondary text-light-on-secondary rounded-sm border border-light-secondary hover:bg-bronze-80 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white transition-colors duration-state-change cursor-pointer"
                  >
                    <span className="font-label text-label-lg uppercase">Explore BuildOS</span>
                  </button>
                  <a
                    href="#platform"
                    className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-sm bg-transparent text-white rounded-sm border border-warm-ivory/35 hover:border-bronze-80 hover:bg-navy-10/40 transition-colors duration-state-change"
                  >
                    <span className="font-label text-label-lg uppercase">Discover the Platform</span>
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                      arrow_downward
                    </span>
                  </a>
                </div>
              </div>

              <div className="lg:col-span-3 border-t lg:border-t-0 lg:border-l border-warm-ivory/25 pt-gutter-md lg:pt-0 lg:pl-gutter-lg flex flex-col gap-gutter-xs">
                <span className="font-mono text-mono-sm text-bronze-80 uppercase tabular-nums">
                  SOLSTICE RIDGE VILLA
                </span>
                <span className="font-body text-body-sm text-warm-ivory/85">
                  Architecture · Structural · MEP · Interiors
                </span>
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
              <div className="lg:col-span-5 flex flex-col gap-gutter-md">
                <div className="flex items-center gap-gutter-sm">
                  <span className="w-5 h-px bg-bronze-40 shrink-0" aria-hidden="true" />
                  <span className="font-label text-label-md uppercase text-bronze-40">
                    ONE SHARED BUILDING MODEL
                  </span>
                </div>
                <h2 className="font-headline font-medium tracking-tight text-headline-lg-mobile lg:text-headline-lg text-light-on-surface text-balance">
                  A New Perspective on Building Design.
                </h2>
                <p className="font-body text-body-lg text-light-on-surface-variant text-pretty">
                  Every great structure relies on dozens of specialists working in harmony. Yet
                  traditional workflows isolate architects, structural engineers, MEP teams, and
                  property owners inside disconnected files.
                </p>
                <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
                  BUILDOS unifies every discipline around one authoritative building model—so
                  spatial decisions, structural calculations, and client approvals move forward
                  together without translation loss.
                </p>
              </div>

              <div className="lg:col-span-7">
                <div className="border border-light-outline-variant/80 bg-light-surface-container-lowest p-gutter-sm rounded-xs">
                  <ImageWithFallback
                    src={IMAGES.studio_coordination}
                    alt="Architectural studio workspace with stone material samples and building elevation drawings"
                    className="w-full h-[460px] object-cover"
                    fallbackLabel="ARCHITECTURAL STUDIO COORDINATION"
                  />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 4. Platform Showcase (5 Alternating Image-and-Text Sections) */}
        <section
          id="platform"
          className="bg-light-surface-container-low py-section border-b border-light-outline-variant/80"
        >
          <div className="max-w-[1360px] mx-auto px-gutter-lg lg:px-page-margin flex flex-col gap-section">
            <div className="flex flex-col gap-gutter-xs max-w-2xl">
              <div className="flex items-center gap-gutter-sm">
                <span className="w-5 h-px bg-bronze-40 shrink-0" aria-hidden="true" />
                <span className="font-label text-label-md uppercase text-bronze-40">
                  THE BUILDOS PLATFORM
                </span>
              </div>
              <h2 className="font-headline font-medium tracking-tight text-headline-lg-mobile lg:text-headline-lg text-light-on-surface">
                Crafted for Every Phase of Architecture &amp; Engineering
              </h2>
            </div>

            {/* Feature 1 */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-center">
              <div className="lg:col-span-7">
                <div className="border border-light-outline-variant/75 bg-light-surface-container-lowest p-gutter-sm rounded-xs">
                  <ImageWithFallback
                    src={IMAGES.feature_2d_studio}
                    alt="High-precision 2D architectural floor plans and elevation drafting"
                    className="w-full h-[400px] object-cover"
                    fallbackLabel="01 · 2D DESIGN STUDIO"
                  />
                </div>
              </div>
              <div className="lg:col-span-5 flex flex-col gap-gutter-md">
                <span className="font-mono text-mono-sm text-bronze-40 uppercase">
                  01 · DRAFTING &amp; DOCUMENTATION
                </span>
                <h3 className="font-headline font-medium tracking-tight text-headline-md text-light-on-surface">
                  Intelligent 2D Design Studio
                </h3>
                <span className="w-8 h-px bg-muted-bronze/60" aria-hidden="true" />
                <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
                  Draft architectural floor plans, reflected ceiling layouts, and construction
                  sections with millimeter accuracy. Every line weight, gridline datum, and
                  dimension string remains live-linked to the master 3D building assembly.
                </p>
                <div>
                  <button
                    type="button"
                    onClick={() => navigate('studio-2d')}
                    className="inline-flex items-center gap-gutter-xs font-label text-label-md uppercase text-bronze-40 hover:text-deep-navy cursor-pointer"
                  >
                    <span>Open 2D Studio</span>
                    <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Feature 2 */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-center">
              <div className="lg:col-span-5 order-2 lg:order-1 flex flex-col gap-gutter-md">
                <span className="font-mono text-mono-sm text-bronze-40 uppercase">
                  02 · SPATIAL COORDINATION
                </span>
                <h3 className="font-headline font-medium tracking-tight text-headline-md text-light-on-surface">
                  Immersive 3D Building Workspace
                </h3>
                <span className="w-8 h-px bg-muted-bronze/60" aria-hidden="true" />
                <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
                  Slice through structural steel frames, concealed MEP ductwork, and travertine
                  facade assemblies in real time. Inspect clearances, sun angles, and material
                  junctions from any elevation before ground is broken.
                </p>
                <div>
                  <button
                    type="button"
                    onClick={() => navigate('workspace-3d')}
                    className="inline-flex items-center gap-gutter-xs font-label text-label-md uppercase text-bronze-40 hover:text-deep-navy cursor-pointer"
                  >
                    <span>Launch 3D Workspace</span>
                    <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
                  </button>
                </div>
              </div>
              <div className="lg:col-span-7 order-1 lg:order-2">
                <div className="border border-light-outline-variant/75 bg-navy-10 p-gutter-sm rounded-xs">
                  <ImageWithFallback
                    src={IMAGES.bim_3d_cutaway}
                    alt="3D BIM cutaway workspace showing structural steel and MEP systems"
                    className="w-full h-[400px] object-cover"
                    fallbackLabel="02 · 3D BIM WORKSPACE"
                  />
                </div>
              </div>
            </div>

            {/* Feature 3 */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-center">
              <div className="lg:col-span-7">
                <div className="border border-light-outline-variant/75 bg-light-surface-container-lowest p-gutter-sm rounded-xs">
                  <ImageWithFallback
                    src={IMAGES.portfolio_interior}
                    alt="Coordinated luxury architectural interior with timber ceiling and bronze mullions"
                    className="w-full h-[400px] object-cover"
                    fallbackLabel="03 · CONNECTED TEAMS"
                  />
                </div>
              </div>
              <div className="lg:col-span-5 flex flex-col gap-gutter-md">
                <span className="font-mono text-mono-sm text-bronze-40 uppercase">
                  03 · MULTI-DISCIPLINE SYNC
                </span>
                <h3 className="font-headline font-medium tracking-tight text-headline-md text-light-on-surface">
                  Connected Engineering Teams
                </h3>
                <span className="w-8 h-px bg-muted-bronze/60" aria-hidden="true" />
                <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
                  Structural, electrical, plumbing, and interior design teams work inside dedicated
                  discipline layers over the same shared model—resolving beam penetrations and
                  luminaire recesses in hours instead of weeks.
                </p>
                <div>
                  <button
                    type="button"
                    onClick={() => navigate('application-workspace')}
                    className="inline-flex items-center gap-gutter-xs font-label text-label-md uppercase text-bronze-40 hover:text-deep-navy cursor-pointer"
                  >
                    <span>Inspect Coordination Model</span>
                    <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Feature 4 */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-center">
              <div className="lg:col-span-5 order-2 lg:order-1 flex flex-col gap-gutter-md">
                <span className="font-mono text-mono-sm text-bronze-40 uppercase">
                  04 · AUTOMATED INTELLIGENCE
                </span>
                <h3 className="font-headline font-medium tracking-tight text-headline-md text-light-on-surface">
                  AI Building Assistant
                </h3>
                <span className="w-8 h-px bg-muted-bronze/60" aria-hidden="true" />
                <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
                  Continuously verify municipal code setbacks, structural load paths, and clash
                  clearances as you design. Receive quiet, actionable engineering recommendations
                  grounded in your project&apos;s exact specifications.
                </p>
                <div>
                  <button
                    type="button"
                    onClick={() => navigate('drawing-import')}
                    className="inline-flex items-center gap-gutter-xs font-label text-label-md uppercase text-bronze-40 hover:text-deep-navy cursor-pointer"
                  >
                    <span>Try Blueprint Recognition</span>
                    <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
                  </button>
                </div>
              </div>
              <div className="lg:col-span-7 order-1 lg:order-2">
                <div className="border border-light-outline-variant/75 bg-light-surface-container-lowest p-gutter-sm rounded-xs">
                  <ImageWithFallback
                    src={IMAGES.feature_ai_assistant}
                    alt="Architectural tablet displaying automated structural and code compliance checks"
                    className="w-full h-[400px] object-cover"
                    fallbackLabel="04 · AI BUILDING ASSISTANT"
                  />
                </div>
              </div>
            </div>

            {/* Feature 5 */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-center">
              <div className="lg:col-span-7">
                <div className="border border-light-outline-variant/75 bg-light-surface-container-lowest p-gutter-sm rounded-xs">
                  <ImageWithFallback
                    src={IMAGES.feature_project_mgmt}
                    alt="Modern concrete and glass residence under construction with field coordination"
                    className="w-full h-[400px] object-cover"
                    fallbackLabel="05 · PROJECT DELIVERY"
                  />
                </div>
              </div>
              <div className="lg:col-span-5 flex flex-col gap-gutter-md">
                <span className="font-mono text-mono-sm text-bronze-40 uppercase">
                  05 · FIELD TO HANDOVER
                </span>
                <h3 className="font-headline font-medium tracking-tight text-headline-md text-light-on-surface">
                  Unified Project Management
                </h3>
                <span className="w-8 h-px bg-muted-bronze/60" aria-hidden="true" />
                <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
                  Track revision sets, RFIs, material schedules, and site milestone sign-offs in
                  one structured ledger. Construction superintendents and clients always see the
                  current approved truth.
                </p>
                <div>
                  <button
                    type="button"
                    onClick={() => navigate('dashboard')}
                    className="inline-flex items-center gap-gutter-xs font-label text-label-md uppercase text-bronze-40 hover:text-deep-navy cursor-pointer"
                  >
                    <span>Open Studio Dashboard</span>
                    <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 5. How It Works */}
        <section
          id="how-it-works"
          className="bg-light-primary text-light-on-primary py-section border-b border-navy-20"
        >
          <div className="max-w-[1360px] mx-auto px-gutter-lg lg:px-page-margin flex flex-col gap-gutter-xl">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-gutter-md border-b border-navy-20 pb-gutter-lg">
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
            </div>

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
                <div
                  key={item.step}
                  className={`${
                    idx === 0 ? 'border-t border-muted-bronze' : 'border-t border-navy-20 hover:border-muted-bronze'
                  } pt-gutter-lg flex flex-col gap-gutter-sm transition-colors duration-state-change`}
                >
                  <span className="font-mono text-mono-md text-bronze-80 tabular-nums">
                    {item.step}
                  </span>
                  <h3 className="font-headline font-medium tracking-tight text-headline-sm text-white">
                    {item.title}
                  </h3>
                  <p className="font-body text-body-sm text-warm-ivory/85">{item.desc}</p>
                </div>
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
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-gutter-md">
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
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-stretch">
              <article
                onClick={() => navigate('application-workspace')}
                className="lg:col-span-12 cursor-pointer bg-light-surface-container-lowest border border-light-outline-variant/75 hover:border-muted-bronze rounded-xs overflow-hidden grid grid-cols-1 lg:grid-cols-12 transition-colors duration-state-change"
              >
                <div className="lg:col-span-7 h-80 lg:h-[420px] bg-light-primary overflow-hidden">
                  <ImageWithFallback
                    src={IMAGES.showcase_commercial_atrium}
                    alt="Contemporary commercial glass and travertine cultural atrium at twilight"
                    className="w-full h-full object-cover"
                    fallbackLabel="LIMMAT CULTURAL ATRIUM"
                  />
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
                    <h3 className="font-headline font-medium tracking-tight text-headline-md text-light-on-surface">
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
                    <span className="material-symbols-outlined text-[18px] text-light-on-surface">
                      arrow_outward
                    </span>
                  </div>
                </div>
              </article>

              <article
                onClick={() => navigate('workspace-3d')}
                className="lg:col-span-6 cursor-pointer h-full bg-light-surface-container-lowest border border-light-outline-variant/75 hover:border-muted-bronze rounded-xs overflow-hidden flex flex-col transition-colors duration-state-change"
              >
                <div className="h-72 bg-light-primary overflow-hidden">
                  <ImageWithFallback
                    src={IMAGES.portfolio_pavilion}
                    alt="Travertine and bronze residential courtyard pavilion at golden hour"
                    className="w-full h-full object-cover"
                    fallbackLabel="SILVERLEAF PAVILION"
                  />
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
                    <span className="material-symbols-outlined text-[18px] text-light-on-surface">
                      arrow_outward
                    </span>
                  </div>
                </div>
              </article>

              <article
                onClick={() => navigate('studio-2d')}
                className="lg:col-span-6 cursor-pointer h-full bg-light-surface-container-lowest border border-light-outline-variant/75 hover:border-muted-bronze rounded-xs overflow-hidden flex flex-col transition-colors duration-state-change"
              >
                <div className="h-72 bg-light-primary overflow-hidden">
                  <ImageWithFallback
                    src={IMAGES.portfolio_interior}
                    alt="Minimalist limestone fireplace and panoramic mountain residence interior"
                    className="w-full h-full object-cover"
                    fallbackLabel="RED MOUNTAIN RESIDENCE"
                  />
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
                    <span className="material-symbols-outlined text-[18px] text-light-on-surface">
                      arrow_outward
                    </span>
                  </div>
                </div>
              </article>
            </div>
          </div>
        </section>

        {/* 7. Final Editorial CTA */}
        <section id="start-project" className="bg-light-surface-variant py-section">
          <div className="max-w-[960px] mx-auto px-gutter-lg text-center flex flex-col items-center gap-gutter-lg">
            <div className="flex items-center gap-gutter-sm">
              <span className="w-5 h-px bg-bronze-30 shrink-0" aria-hidden="true" />
              <span className="font-label text-label-md uppercase text-bronze-30">
                BEGIN WITH CLARITY
              </span>
              <span className="w-5 h-px bg-bronze-30 shrink-0" aria-hidden="true" />
            </div>
            <h2 className="font-display font-medium tracking-tight text-display-md-mobile lg:text-display-md text-light-on-surface text-balance">
              Every Great Building Begins With a Shared Vision.
            </h2>
            <p className="font-body text-body-lg text-light-on-surface-variant max-w-xl text-pretty">
              Unite your architectural studio, engineering consultants, and clients inside one calm,
              authoritative building workspace.
            </p>
            <button
              type="button"
              onClick={() => navigate('create-project')}
              className="inline-flex items-center justify-center px-gutter-xl py-gutter-md bg-light-primary text-light-on-primary rounded-sm border border-light-primary hover:bg-navy-20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-muted-bronze transition-colors duration-state-change cursor-pointer"
            >
              <span className="font-label text-label-lg uppercase">Start Your Project</span>
            </button>
          </div>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
};
