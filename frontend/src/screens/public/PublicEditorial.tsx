import React from 'react';
import { useBuildOS } from '../../context/BuildOSContext';
import { IMAGES } from '../../data/mockData';
import { ImageWithFallback } from '../../components/ImageWithFallback';
import { PublicFooter, PublicHeader } from '../../components/PublicChrome';

export const PublicEditorial: React.FC = () => {
  const { navigate } = useBuildOS();

  const disciplines = [
    { code: '01', name: 'Architecture', desc: 'Spatial massing, envelope assemblies, datum control, and life-safety egress.' },
    { code: '02', name: 'Structural Engineering', desc: 'Wide-flange cantilevers, post-tensioned slabs, and seismic load paths.' },
    { code: '03', name: 'Electrical Systems', desc: '240V recessed lighting buses, DALI-2 scenes, and solar microgrid conduits.' },
    { code: '04', name: 'Plumbing & Hydronics', desc: 'Radiant floor manifolds, copper supply trunks, and gravity drainage slopes.' },
    { code: '05', name: 'HVAC & Mechanical', desc: 'Linear slot diffusers, acoustic attenuation, and concealed soffit plenums.' },
    { code: '06', name: 'Interior Architecture', desc: 'Bookmatched travertine millwork, bronze hardware schedules, and acoustic timber.' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface">
      <PublicHeader transparentOverHero activeNav="editorial" />

      <main className="flex-1">
        {/* Editorial Hero */}
        <section className="relative bg-light-primary text-white min-h-[78vh] flex items-end overflow-hidden">
          <ImageWithFallback
            src={IMAGES.hero_residence_twilight}
            alt="Twilight architectural residence cantilevered over desert ridge"
            className="absolute inset-0 w-full h-full object-cover"
            fallbackLabel="ARCHITECTURAL MONOGRAPH"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-navy-10 via-deep-navy/60 to-deep-navy/35" />

          <div className="relative z-10 w-full max-w-[1360px] mx-auto px-gutter-lg lg:px-page-margin pt-32 pb-section">
            <div className="max-w-3xl flex flex-col gap-gutter-md">
              <span className="font-label text-label-md uppercase text-bronze-80">
                ABOUT BUILDOS · ARCHITECTURAL MONOGRAPH
              </span>
              <h1 className="font-display font-medium text-display-lg-mobile lg:text-display-lg text-white text-balance">
                Precision Geometry as a Shared Cultural Language.
              </h1>
              <p className="font-body text-body-lg text-warm-ivory/90 max-w-2xl">
                When structural engineering, environmental systems, and bespoke interior craft share
                one authoritative digital twin, architectural ambition reaches site intact.
              </p>
            </div>
          </div>
        </section>

        {/* Studio Philosophy + 3 KPIs */}
        <section className="py-section bg-light-surface border-b border-light-outline-variant">
          <div className="max-w-[1360px] mx-auto px-gutter-lg lg:px-page-margin grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-start">
            <div className="lg:col-span-6 flex flex-col gap-gutter-md">
              <span className="font-label text-label-md uppercase text-bronze-40">
                STUDIO MANIFESTO
              </span>
              <h2 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-light-on-surface">
                Eliminating Translation Loss Between Studio &amp; Site.
              </h2>
              <p className="font-body text-body-lg text-light-on-surface-variant">
                Contemporary residences and cultural landmarks demand sub-millimeter coordination
                between stone fabricators, steel erectors, and mechanical subcontractors. BUILDOS
                replaces fragmented redlines with live geometric truth.
              </p>
            </div>

            <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-3 gap-gutter-md">
              <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-lg flex flex-col gap-gutter-xs">
                <span className="font-headline text-display-md text-light-on-surface tabular-nums">
                  99.4%
                </span>
                <span className="font-label text-label-sm uppercase text-bronze-40">
                  CLASH-FREE HANDOVER
                </span>
                <span className="font-body text-body-sm text-light-outline">
                  Pre-construction coordination rate across active commissions.
                </span>
              </div>
              <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-lg flex flex-col gap-gutter-xs">
                <span className="font-headline text-display-md text-light-on-surface tabular-nums">
                  6
                </span>
                <span className="font-label text-label-sm uppercase text-bronze-40">
                  UNIFIED DISCIPLINES
                </span>
                <span className="font-body text-body-sm text-light-outline">
                  Simultaneous live layers in one building assembly.
                </span>
              </div>
              <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-lg flex flex-col gap-gutter-xs">
                <span className="font-headline text-display-md text-light-on-surface tabular-nums">
                  1.2mm
                </span>
                <span className="font-label text-label-sm uppercase text-bronze-40">
                  DATUM TOLERANCE
                </span>
                <span className="font-body text-body-sm text-light-outline">
                  Verified fabrication accuracy from CAD to steel mill.
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* 6-Discipline Coordination Matrix */}
        <section className="py-section bg-light-surface-container-low border-b border-light-outline-variant">
          <div className="max-w-[1360px] mx-auto px-gutter-lg lg:px-page-margin flex flex-col gap-gutter-xl">
            <div className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md uppercase text-bronze-40">
                COORDINATION MATRIX
              </span>
              <h2 className="font-headline text-headline-lg text-light-on-surface">
                Six Engineering Layers. One Model.
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-lg">
              {disciplines.map((d) => (
                <article
                  key={d.code}
                  className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-lg flex flex-col gap-gutter-sm"
                >
                  <span className="font-mono text-mono-sm text-bronze-40 tabular-nums">
                    LAYER {d.code}
                  </span>
                  <h3 className="font-headline text-headline-sm text-light-on-surface">
                    {d.name}
                  </h3>
                  <p className="font-body text-body-sm text-light-on-surface-variant">{d.desc}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Featured Commissions */}
        <section className="py-section bg-light-surface border-b border-light-outline-variant">
          <div className="max-w-[1360px] mx-auto px-gutter-lg lg:px-page-margin flex flex-col gap-gutter-xl">
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-headline-lg text-light-on-surface">
                Featured Commissions
              </h2>
              <span className="font-mono text-mono-sm text-light-outline">SCOTTSDALE · ASPEN</span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-xl">
              <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs overflow-hidden flex flex-col">
                <ImageWithFallback
                  src={IMAGES.portfolio_pavilion}
                  alt="Silverleaf Travertine Courtyard"
                  className="w-full h-80 object-cover"
                  fallbackLabel="SILVERLEAF PAVILION"
                />
                <div className="p-gutter-xl flex flex-col gap-gutter-sm">
                  <span className="font-mono text-mono-sm text-bronze-40">
                    PARADISE VALLEY · 11,400 SQ FT
                  </span>
                  <h3 className="font-headline text-headline-md text-light-on-surface">
                    Camelback Ridge Pavilion
                  </h3>
                  <p className="font-body text-body-md text-light-on-surface-variant">
                    Post-tensioned roof cantilevers and bronze curtain walls coordinated across all
                    six layers with automated clash resolution.
                  </p>
                </div>
              </article>

              <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs overflow-hidden flex flex-col">
                <ImageWithFallback
                  src={IMAGES.portfolio_interior}
                  alt="Red Mountain Limestone Residence"
                  className="w-full h-80 object-cover"
                  fallbackLabel="RED MOUNTAIN RESIDENCE"
                />
                <div className="p-gutter-xl flex flex-col gap-gutter-sm">
                  <span className="font-mono text-mono-sm text-bronze-40">
                    ASPEN · 9,650 SQ FT
                  </span>
                  <h3 className="font-headline text-headline-md text-light-on-surface">
                    Red Mountain Limestone Residence
                  </h3>
                  <p className="font-body text-body-md text-light-on-surface-variant">
                    Rift white oak acoustics, recessed 2700K architectural track lighting, and honed
                    travertine millwork delivered at 100% approval.
                  </p>
                </div>
              </article>
            </div>
          </div>
        </section>

        {/* Workspace Bridge */}
        <section className="py-section bg-light-primary text-white">
          <div className="max-w-[1360px] mx-auto px-gutter-lg lg:px-page-margin grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-center">
            <div className="lg:col-span-5 flex flex-col gap-gutter-md">
              <span className="font-label text-label-md uppercase text-bronze-80">
                STEP INSIDE THE MODEL
              </span>
              <h2 className="font-headline text-headline-lg text-white">
                Inspect Live Engineering Coordination.
              </h2>
              <p className="font-body text-body-md text-warm-ivory/85">
                Enter the live BUILDOS Application Workspace to toggle discipline layers, inspect
                W18x50 cantilever beams, and verify 2D &amp; 3D tolerances.
              </p>
              <div className="pt-gutter-xs">
                <button
                  type="button"
                  onClick={() => navigate('engineering')}
                  className="px-gutter-lg py-gutter-sm bg-light-secondary text-light-on-secondary rounded-sm hover:bg-bronze-80 font-label text-label-lg uppercase cursor-pointer"
                >
                  Enter Workspace
                </button>
              </div>
            </div>

            <div className="lg:col-span-7">
              <div className="bg-navy-10 border border-navy-20 p-gutter-sm rounded-xs">
                <ImageWithFallback
                  src={IMAGES.workspace_bim_viewport}
                  alt="BUILDOS BIM viewport showing architectural and engineering bridge"
                  className="w-full h-[360px] object-cover"
                  fallbackLabel="LIVE BIM WORKSPACE"
                />
              </div>
            </div>
          </div>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
};
