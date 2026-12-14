import React from 'react';
import { useBuildOS } from '../../context/BuildOSContext';
import { IMAGES } from '../../data/mockData';
import { ImageWithFallback } from '../../components/ImageWithFallback';
import { PublicFooter, PublicHeader } from '../../components/PublicChrome';

export const ProductShowcase: React.FC = () => {
  const { navigate } = useBuildOS();

  const modules = [
    {
      num: '01 · PARAMETRIC DRAFTING',
      title: '2D Design Studio',
      desc: 'Compose dimensionally exact floor plans, wall assemblies, and architectural schedules with CAD snapping, live line weights, and instant floor-stack coordination.',
      bullets: [
        'Millimeter-accurate grid snapping & orthographic rules',
        'Auto-syncing door, window, and material schedules',
        'One-click right-click inspection inside 3D volumes',
      ],
      image: IMAGES.feature_2d_studio,
      cta: 'Open 2D Studio',
      route: 'studio-2d' as const,
      darkFrame: false,
    },
    {
      num: '02 · SPATIAL BIM MODELING',
      title: '3D Building Workspace',
      desc: 'Inspect full architectural geometry, structural steel frames, and concealed mechanical systems in an interactive cutaway environment built for technical clarity.',
      bullets: [
        'Real-time exploded floor planes & section slicing',
        'Daylight & twilight atmospheric illumination studies',
        'Bi-directional inspector synchronized with 2D plans',
      ],
      image: IMAGES.bim_3d_cutaway,
      cta: 'Launch 3D Workspace',
      route: 'workspace-3d' as const,
      darkFrame: true,
    },
    {
      num: '03 · DISCIPLINE LAYERS',
      title: 'Engineering Collaboration',
      desc: 'Structural, MEP, electrical, and interior teams collaborate over dedicated discipline layers—logging and approving girder penetrations without conflicting file versions.',
      bullets: [
        'Automated clash detection across 6 engineering layers',
        'Tracked penetration sign-offs & clearance tolerances',
        'Live studio presence indicators & coordination log',
      ],
      image: IMAGES.studio_coordination,
      cta: 'Open Coordination Log',
      route: 'application-workspace' as const,
      darkFrame: false,
    },
    {
      num: '04 · INTELLIGENT VERIFICATION',
      title: 'AI Building Assistant',
      desc: 'Convert scanned PDFs, DXF/DWG sheets, and legacy blueprints into structured BIM entities while checking municipal setbacks and structural load continuity.',
      bullets: [
        'Automated wall, opening, and gridline extraction',
        'Confidence scoring with one-click engineering review',
        'Instant conversion into editable 2D & 3D assemblies',
      ],
      image: IMAGES.feature_ai_assistant,
      cta: 'Open Import Center',
      route: 'drawing-import' as const,
      darkFrame: false,
    },
    {
      num: '05 · REVISION DISCIPLINE',
      title: 'Project Version Control',
      desc: 'Every milestone, structural revision, and millwork schedule is preserved in an immutable audit trail so construction teams never build from superseded sheets.',
      bullets: [
        'Immutable numbered revisions (REV 01.0 → REV 11.0)',
        'Side-by-side discipline approval checklists',
        'Full change attribution across studio collaborators',
      ],
      image: IMAGES.showcase_version_control,
      cta: 'View Revision Ledger',
      route: 'dashboard' as const,
      darkFrame: false,
    },
    {
      num: '06 · CLIENT TRANSPARENCY',
      title: 'Customer Portal & Sign-Off',
      desc: 'Present calm, uncluttered architectural walkthroughs and material finish palettes to property owners for decisive sign-offs at every schematic milestone.',
      bullets: [
        'Curated visual walkthroughs free of CAD clutter',
        'Material finish boards & travertine/bronze schedules',
        'Structured owner approvals tied directly to model locks',
      ],
      image: IMAGES.showcase_customer_portal,
      cta: 'Explore Commissions',
      route: 'editorial' as const,
      darkFrame: false,
    },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface">
      <PublicHeader activeNav="showcase" />

      <main className="flex-1 pt-20">
        {/* Hero */}
        <section className="bg-light-primary text-white py-section border-b border-navy-20">
          <div className="max-w-[1360px] mx-auto px-gutter-lg lg:px-page-margin grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-center">
            <div className="lg:col-span-5 flex flex-col gap-gutter-md">
              <div className="flex items-center gap-gutter-sm">
                <span className="w-5 h-px bg-muted-bronze shrink-0" />
                <span className="font-label text-label-md uppercase text-bronze-80">
                  PLATFORM ARCHITECTURE · 6 MODULES
                </span>
              </div>
              <h1 className="font-display font-medium tracking-tight text-display-md-mobile lg:text-display-md text-white text-balance">
                Every Architectural Instrument in One Workspace.
              </h1>
              <p className="font-body text-body-lg text-warm-ivory/85 text-pretty">
                Built from the ground up to replace fragmented CAD exports, static PDFs, and
                siloed engineering markups with one synchronized architectural truth.
              </p>
              <div className="flex flex-wrap items-center gap-gutter-md pt-gutter-xs">
                <button
                  type="button"
                  onClick={() => navigate('workspace-3d')}
                  className="px-gutter-lg py-gutter-sm bg-light-secondary text-light-on-secondary rounded-sm border border-light-secondary hover:bg-bronze-80 font-label text-label-lg uppercase cursor-pointer"
                >
                  Launch Live Workspace
                </button>
                <button
                  type="button"
                  onClick={() => navigate('contact')}
                  className="px-gutter-lg py-gutter-sm bg-transparent text-white rounded-sm border border-warm-ivory/35 hover:border-bronze-80 font-label text-label-lg uppercase cursor-pointer"
                >
                  Book Studio Demo
                </button>
              </div>
            </div>

            <div className="lg:col-span-7">
              <div className="bg-navy-10 border border-navy-20 p-gutter-sm rounded-xs">
                <ImageWithFallback
                  src={IMAGES.bim_3d_cutaway}
                  alt="Master 3D architectural BIM cutaway model"
                  className="w-full h-[420px] object-cover"
                  fallbackLabel="MASTER 3D MODEL WORKSPACE"
                />
              </div>
            </div>
          </div>
        </section>

        {/* 6 Showcase Sections */}
        <section className="py-section bg-light-surface">
          <div className="max-w-[1360px] mx-auto px-gutter-lg lg:px-page-margin flex flex-col gap-section">
            {modules.map((mod, idx) => {
              const imageFirst = idx % 2 === 0;
              return (
                <div
                  key={mod.num}
                  className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-center pb-section border-b border-light-outline-variant/75 last:border-b-0 last:pb-0"
                >
                  <div className={`lg:col-span-7 ${imageFirst ? '' : 'lg:order-2'}`}>
                    <div
                      className={`border border-light-outline-variant/80 p-gutter-sm rounded-xs ${
                        mod.darkFrame ? 'bg-navy-10' : 'bg-light-surface-container-lowest'
                      }`}
                    >
                      <ImageWithFallback
                        src={mod.image}
                        alt={mod.title}
                        className="w-full h-[380px] object-cover"
                        fallbackLabel={mod.title.toUpperCase()}
                      />
                    </div>
                  </div>
                  <div
                    className={`lg:col-span-5 flex flex-col gap-gutter-md ${
                      imageFirst ? '' : 'lg:order-1'
                    }`}
                  >
                    <span className="font-mono text-mono-sm text-bronze-40 uppercase">
                      {mod.num}
                    </span>
                    <h2 className="font-headline font-medium text-headline-md text-light-on-surface">
                      {mod.title}
                    </h2>
                    <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
                      {mod.desc}
                    </p>
                    <ul className="flex flex-col gap-gutter-xs border-t border-light-outline-variant/70 pt-gutter-md">
                      {mod.bullets.map((b) => (
                        <li key={b} className="flex items-start gap-gutter-sm">
                          <span className="w-1.5 h-1.5 bg-muted-bronze mt-2 shrink-0" />
                          <span className="font-body text-body-sm text-light-on-surface-variant">
                            {b}
                          </span>
                        </li>
                      ))}
                    </ul>
                    <div className="pt-gutter-xs">
                      <button
                        type="button"
                        onClick={() => navigate(mod.route)}
                        className="inline-flex items-center gap-gutter-xs px-gutter-lg py-gutter-sm bg-light-primary text-light-on-primary rounded-sm hover:bg-navy-20 font-label text-label-md uppercase cursor-pointer"
                      >
                        <span>{mod.cta}</span>
                        <span className="material-symbols-outlined text-[16px]">arrow_outward</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Dual CTA */}
        <section className="bg-light-surface-variant py-section border-t border-light-outline-variant">
          <div className="max-w-[960px] mx-auto px-gutter-lg text-center flex flex-col items-center gap-gutter-md">
            <span className="font-label text-label-md uppercase text-bronze-30">
              READY FOR PRACTICE
            </span>
            <h2 className="font-display text-display-md-mobile lg:text-display-md text-light-on-surface">
              Experience Unified Architectural Engineering.
            </h2>
            <div className="flex flex-wrap justify-center gap-gutter-md pt-gutter-sm">
              <button
                type="button"
                onClick={() => navigate('create-account')}
                className="px-gutter-xl py-gutter-sm bg-light-primary text-light-on-primary rounded-sm hover:bg-navy-20 font-label text-label-lg uppercase cursor-pointer"
              >
                Create Studio Account
              </button>
              <button
                type="button"
                onClick={() => navigate('component-library')}
                className="px-gutter-xl py-gutter-sm bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant rounded-sm hover:border-light-primary font-label text-label-lg uppercase cursor-pointer"
              >
                Browse Component Library
              </button>
            </div>
          </div>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
};
