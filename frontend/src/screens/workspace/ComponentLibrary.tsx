import React, { useState } from 'react';
import { AppShell } from '../../components/AppShell';
import { EmptyStatePanel } from '../../components/UXPrimitives';
import { useBuildOS } from '../../context/BuildOSContext';
import { BuildingComponentItem } from '../../types/buildos';

function ComponentSvg({ id }: { id: string }) {
  switch (id) {
    case 'ARC-W240':
      return (
        <svg viewBox="0 0 120 72" className="w-28 h-20">
          <rect x="10" y="14" width="100" height="44" fill="none" stroke="#172A35" strokeWidth="1.5" />
          <line x1="10" y1="26" x2="110" y2="26" stroke="#B18B60" strokeWidth="1" strokeDasharray="3 2" />
          <line x1="10" y1="46" x2="110" y2="46" stroke="#B18B60" strokeWidth="1" strokeDasharray="3 2" />
        </svg>
      );
    case 'ARC-D090':
      return (
        <svg viewBox="0 0 120 72" className="w-28 h-20">
          <rect x="38" y="8" width="44" height="56" fill="none" stroke="#172A35" strokeWidth="1.5" />
          <line x1="48" y1="8" x2="48" y2="64" stroke="#B18B60" strokeWidth="1" />
          <circle cx="75" cy="36" r="2" fill="#B18B60" />
        </svg>
      );
    case 'ARC-G300':
      return (
        <svg viewBox="0 0 120 72" className="w-28 h-20">
          <rect x="14" y="10" width="92" height="52" fill="none" stroke="#172A35" strokeWidth="1.5" />
          <line x1="45" y1="10" x2="45" y2="62" stroke="#172A35" strokeWidth="1" />
          <line x1="75" y1="10" x2="75" y2="62" stroke="#172A35" strokeWidth="1" />
          <line x1="14" y1="36" x2="106" y2="36" stroke="#B18B60" strokeWidth="1" />
        </svg>
      );
    case 'STR-C350':
      return (
        <svg viewBox="0 0 120 72" className="w-28 h-20">
          <path d="M35 16 H85 M60 16 V56 M35 56 H85" fill="none" stroke="#172A35" strokeWidth="3" />
          <rect x="28" y="10" width="64" height="52" fill="none" stroke="#B18B60" strokeWidth="1" strokeDasharray="2 2" />
        </svg>
      );
    case 'STR-B450':
      return (
        <svg viewBox="0 0 120 72" className="w-28 h-20">
          <rect x="10" y="24" width="100" height="24" fill="none" stroke="#172A35" strokeWidth="1.5" />
          <line x1="10" y1="30" x2="110" y2="30" stroke="#B18B60" strokeWidth="1" />
          <line x1="10" y1="42" x2="110" y2="42" stroke="#B18B60" strokeWidth="1" />
        </svg>
      );
    case 'STR-S220':
      return (
        <svg viewBox="0 0 120 72" className="w-28 h-20">
          <polygon points="15,44 60,20 105,44 60,64" fill="none" stroke="#172A35" strokeWidth="1.5" />
          <line x1="35" y1="33" x2="85" y2="54" stroke="#B18B60" strokeWidth="1" />
        </svg>
      );
    case 'ARC-ST01':
      return (
        <svg viewBox="0 0 120 72" className="w-28 h-20">
          <polyline points="16,58 34,58 34,46 52,46 52,34 70,34 70,22 88,22 88,12 104,12" fill="none" stroke="#172A35" strokeWidth="1.5" />
        </svg>
      );
    case 'PLM-P100':
      return (
        <svg viewBox="0 0 120 72" className="w-28 h-20">
          <line x1="16" y1="24" x2="104" y2="24" stroke="#172A35" strokeWidth="2" />
          <line x1="16" y1="48" x2="104" y2="48" stroke="#B18B60" strokeWidth="2" />
          <line x1="36" y1="24" x2="36" y2="48" stroke="#172A35" strokeWidth="1" />
          <line x1="60" y1="24" x2="60" y2="48" stroke="#172A35" strokeWidth="1" />
          <line x1="84" y1="24" x2="84" y2="48" stroke="#172A35" strokeWidth="1" />
        </svg>
      );
    case 'HVC-D400':
      return (
        <svg viewBox="0 0 120 72" className="w-28 h-20">
          <rect x="14" y="24" width="92" height="24" fill="none" stroke="#172A35" strokeWidth="1.5" />
          <line x1="14" y1="32" x2="106" y2="32" stroke="#B18B60" strokeWidth="1" />
          <line x1="14" y1="40" x2="106" y2="40" stroke="#B18B60" strokeWidth="1" />
        </svg>
      );
    case 'FRN-T280':
      return (
        <svg viewBox="0 0 120 72" className="w-28 h-20">
          <rect x="16" y="20" width="88" height="8" fill="none" stroke="#172A35" strokeWidth="1.5" />
          <rect x="28" y="28" width="12" height="30" fill="none" stroke="#B18B60" strokeWidth="1.2" />
          <rect x="80" y="28" width="12" height="30" fill="none" stroke="#B18B60" strokeWidth="1.2" />
        </svg>
      );
    case 'ELC-L120':
      return (
        <svg viewBox="0 0 120 72" className="w-28 h-20">
          <rect x="12" y="30" width="96" height="12" fill="none" stroke="#172A35" strokeWidth="1.5" />
          <circle cx="32" cy="36" r="3" fill="#B18B60" />
          <circle cx="60" cy="36" r="3" fill="#B18B60" />
          <circle cx="88" cy="36" r="3" fill="#B18B60" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 120 72" className="w-28 h-20">
          <rect x="26" y="24" width="14" height="24" fill="none" stroke="#172A35" strokeWidth="1.5" />
          <path d="M40 36 H82 V46" fill="none" stroke="#B18B60" strokeWidth="2" />
        </svg>
      );
  }
}

const DISCIPLINES = [
  'All',
  'Architectural',
  'Structural',
  'Electrical',
  'Plumbing',
  'HVAC',
  'Furniture',
  'Interior elements',
] as const;

const CATEGORIES = [
  'All',
  'Walls',
  'Doors',
  'Windows',
  'Columns',
  'Beams',
  'Slabs',
  'Stairs',
  'Pipes',
  'Ducts',
  'Furniture',
  'Lighting',
  'Fixtures',
] as const;

export const ComponentLibrary: React.FC = () => {
  const { navigate, components, toggleFavoriteComponent, stageComponent } = useBuildOS();

  const [customItems, setCustomItems] = useState<BuildingComponentItem[]>([]);
  const [search, setSearch] = useState('');
  const [activeDisc, setActiveDisc] = useState<string>('All');
  const [activeCat, setActiveCat] = useState<string>('All');
  const [quickMode, setQuickMode] = useState<'recent' | 'favorites' | null>(null);
  const [selectedId, setSelectedId] = useState('ARC-W240');
  const [addedToast, setAddedToast] = useState(false);

  const allItems = [...customItems, ...components];

  const filtered = allItems.filter((c) => {
    if (activeDisc !== 'All' && c.discipline !== activeDisc) return false;
    if (activeCat !== 'All' && c.category !== activeCat) return false;
    if (quickMode === 'recent' && !c.recent) return false;
    if (quickMode === 'favorites' && !c.favorite) return false;
    const q = search.trim().toLowerCase();
    if (
      q &&
      !(
        c.name.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q) ||
        c.material.toLowerCase().includes(q)
      )
    ) {
      return false;
    }
    return true;
  });

  const selected = allItems.find((c) => c.id === selectedId) || allItems[0];

  const handleUploadCustom = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const id = `CUS-${100 + customItems.length}`;
    const newItem: BuildingComponentItem = {
      id,
      code: id,
      name: file.name.replace(/\.[^/.]+$/, ''),
      discipline: 'Architectural',
      category: 'Fixtures',
      dimensions: '2400 × 1200 × 200 mm',
      material: 'Custom Imported BIM Assembly',
      manufacturer: 'Studio Custom Upload',
      fireRating: 'Verified IFC',
      recent: true,
      favorite: true,
    };
    setCustomItems((prev) => [newItem, ...prev]);
    setSelectedId(id);
  };

  return (
    <AppShell>
      <div className="flex-1 flex flex-col bg-light-surface text-light-on-surface">
        {/* Compact Library Ribbon */}
        <header className="bg-light-primary text-light-on-primary border-b border-navy-20 h-12 px-gutter-md flex items-center justify-between gap-gutter-md">
          <div className="flex items-center gap-gutter-sm">
            <span className="font-mono text-mono-sm text-bronze-80 uppercase">
              BIM COMPONENT CATALOGUE
            </span>
          </div>

        <div className="hidden md:flex items-center gap-gutter-sm flex-1 max-w-lg">
          <div className="flex-1 flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs bg-navy-20 border border-navy-20 rounded-xs">
            <span className="material-symbols-outlined text-[16px] text-warm-ivory">search</span>
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Search building components"
              placeholder="Search walls, beams, ducts, BIM ID..."
              className="w-full bg-transparent border-0 p-0 font-body text-body-sm text-white placeholder:text-warm-ivory/60 focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={() => setQuickMode((m) => (m === 'recent' ? null : 'recent'))}
            className={`px-gutter-sm py-gutter-xs rounded-xs font-label text-label-sm uppercase border cursor-pointer ${
              quickMode === 'recent'
                ? 'bg-navy-20 border-muted-bronze text-white'
                : 'bg-navy-20 border-transparent text-warm-ivory hover:text-white'
            }`}
          >
            Recently Used
          </button>
          <button
            type="button"
            onClick={() => setQuickMode((m) => (m === 'favorites' ? null : 'favorites'))}
            className={`px-gutter-sm py-gutter-xs rounded-xs font-label text-label-sm uppercase border cursor-pointer ${
              quickMode === 'favorites'
                ? 'bg-navy-20 border-muted-bronze text-white'
                : 'bg-navy-20 border-transparent text-warm-ivory hover:text-white'
            }`}
          >
            Favorites
          </button>
        </div>

        <label className="cursor-pointer inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-xs bg-light-secondary text-light-on-secondary rounded-sm border border-light-secondary hover:bg-bronze-80 transition-colors duration-state-change">
          <span className="material-symbols-outlined text-[16px]">upload_file</span>
          <span className="font-label text-label-md uppercase">Upload Custom</span>
          <input
            type="file"
            accept=".ifc,.rfa,.dwg,.obj"
            onChange={handleUploadCustom}
            className="sr-only"
          />
        </label>
      </header>

      {/* Main 3-Pane Library */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 bg-light-surface">
        {/* Left: 7 Disciplines */}
        <aside className="lg:col-span-3 xl:col-span-2 bg-light-surface-container-lowest border-b lg:border-b-0 lg:border-r border-light-outline-variant flex flex-col lg:sticky lg:top-[56px] lg:self-start lg:max-h-[calc(100vh-56px)] lg:overflow-y-auto arch-scroll">
          <div className="px-gutter-md py-gutter-sm border-b border-light-outline-variant flex items-center justify-between bg-ivory-95/60">
            <span className="font-label text-label-md uppercase text-light-on-surface">
              Disciplines
            </span>
            <span className="font-mono text-mono-sm text-bronze-40">7 GROUPS</span>
          </div>

          <nav
            aria-label="Component disciplines"
            className="p-gutter-sm flex flex-row lg:flex-col gap-gutter-xs overflow-x-auto"
          >
            {DISCIPLINES.map((disc) => {
              const count =
                disc === 'All'
                  ? allItems.length
                  : allItems.filter((c) => c.discipline === disc).length;
              const active = activeDisc === disc;
              return (
                <button
                  key={disc}
                  type="button"
                  onClick={() => setActiveDisc(disc)}
                  className={`text-left px-gutter-sm py-gutter-sm rounded-xs flex items-center justify-between shrink-0 border-l-2 transition-colors cursor-pointer ${
                    active
                      ? 'bg-ivory-95 border-l-muted-bronze border-y border-r border-y-light-outline-variant/60 border-r-light-outline-variant/60 font-medium'
                      : 'border-l-transparent border border-transparent hover:bg-light-surface-container-low'
                  }`}
                >
                  <span className="font-body text-body-sm text-light-on-surface">
                    {disc === 'All' ? 'All Disciplines' : disc}
                  </span>
                  <span
                    className={`font-mono text-mono-sm tabular-nums ${
                      active ? 'text-bronze-30' : 'text-light-outline'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </nav>

          <div className="mt-auto p-gutter-md border-t border-light-outline-variant bg-light-surface-container-low hidden lg:flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm uppercase text-bronze-40">
              DRAG &amp; DROP PLACEMENT
            </span>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Stage any component to place it directly inside the 2D Design Studio or 3D Workspace.
            </p>
          </div>
        </aside>

        {/* Center Grid */}
        <main className="lg:col-span-6 xl:col-span-7 p-gutter-md flex flex-col gap-gutter-md">
          <div className="flex flex-wrap items-center gap-gutter-xs pb-gutter-sm border-b border-light-outline-variant">
            {CATEGORIES.map((cat) => {
              const active = activeCat === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setActiveCat(cat)}
                  className={`px-gutter-sm py-gutter-xs rounded-xs font-label text-label-sm uppercase cursor-pointer ${
                    active
                      ? 'bg-light-primary text-light-on-primary'
                      : 'bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface-variant hover:border-light-primary'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>

          {filtered.length === 0 ? (
            <EmptyStatePanel
              icon="category"
              title="No Components Match Filters"
              description="Adjust your discipline, category, or search term to view canonical BIM components."
              actionLabel="Reset Filters"
              onAction={() => {
                setSearch('');
                setActiveDisc('All');
                setActiveCat('All');
                setQuickMode(null);
              }}
            />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-gutter-md">
              {filtered.map((c) => {
              const isSel = c.id === selected?.id;
              return (
                <article
                  key={c.id}
                  onClick={() => {
                    setSelectedId(c.id);
                    setAddedToast(false);
                  }}
                  className={`cursor-pointer bg-light-surface-container-lowest border rounded-xs p-gutter-md flex flex-col gap-gutter-sm transition-all duration-state-change ${
                    isSel
                      ? 'border-muted-bronze shadow-sm ring-1 ring-muted-bronze/30'
                      : 'border-light-outline-variant hover:border-deep-navy/40 hover:shadow-xs'
                  }`}
                >
                  <div className="h-28 bg-light-surface border border-light-outline-variant rounded-xs flex items-center justify-center relative">
                    <ComponentSvg id={c.id} />
                    <span className="absolute top-1.5 right-1.5 font-mono text-mono-sm text-light-outline">
                      {c.code}
                    </span>
                  </div>
                  <div className="flex flex-col gap-gutter-xs">
                    <div className="flex items-center justify-between gap-gutter-xs">
                      <span className="font-label text-label-sm uppercase text-bronze-40">
                        {c.category}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleFavoriteComponent(c.id);
                        }}
                        aria-label="Toggle favorite"
                        className="cursor-pointer"
                      >
                        <span
                          className={`material-symbols-outlined text-[15px] ${
                            c.favorite ? 'text-muted-bronze' : 'text-light-outline'
                          }`}
                          style={c.favorite ? { fontVariationSettings: "'FILL' 1" } : undefined}
                        >
                          star
                        </span>
                      </button>
                    </div>
                    <h3 className="font-body text-title-sm text-light-on-surface">{c.name}</h3>
                    <span className="font-mono text-mono-sm text-light-outline tabular-nums">
                      {c.dimensions}
                    </span>
                  </div>
                </article>
              );
            })}
            </div>
          )}
        </main>

        {/* Right Inspector */}
        {selected && (
          <aside className="lg:col-span-3 bg-light-surface-container-lowest border-t lg:border-t-0 lg:border-l border-light-outline-variant flex flex-col lg:sticky lg:top-[56px] lg:self-start lg:max-h-[calc(100vh-56px)] lg:overflow-y-auto arch-scroll">
            <div className="px-gutter-md py-gutter-sm border-b border-light-outline-variant flex items-center justify-between bg-ivory-95/60">
              <span className="font-label text-label-md uppercase text-light-on-surface">
                Component Inspector
              </span>
              <span className="font-mono text-mono-sm text-bronze-40">{selected.code}</span>
            </div>

            <div className="p-gutter-md flex flex-col gap-gutter-lg">
              <div className="bg-light-surface border border-light-outline-variant rounded-xs p-gutter-md flex flex-col items-center justify-center gap-gutter-xs">
                <div className="w-full h-36 flex items-center justify-center">
                  <ComponentSvg id={selected.id} />
                </div>
                <span className="font-mono text-mono-sm text-light-outline">
                  ORTHOGRAPHIC ELEVATION · 1:20
                </span>
              </div>

              <div className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm uppercase text-bronze-40">
                  {selected.discipline.toUpperCase()} · {selected.category.toUpperCase()}
                </span>
                <h2 className="font-headline text-headline-sm text-light-on-surface">
                  {selected.name}
                </h2>
              </div>

              <div className="border-t border-light-outline-variant pt-gutter-md grid grid-cols-2 gap-gutter-sm">
                <div className="p-gutter-sm bg-light-surface-container-low border border-light-outline-variant rounded-xs">
                  <span className="font-label text-label-sm uppercase text-light-outline block">
                    Dimensions
                  </span>
                  <span className="font-mono text-mono-sm text-light-on-surface tabular-nums">
                    {selected.dimensions}
                  </span>
                </div>
                <div className="p-gutter-sm bg-light-surface-container-low border border-light-outline-variant rounded-xs">
                  <span className="font-label text-label-sm uppercase text-light-outline block">
                    Material
                  </span>
                  <span className="font-body text-body-sm text-light-on-surface">
                    {selected.material}
                  </span>
                </div>
              </div>

              <div className="border-t border-light-outline-variant pt-gutter-md flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm uppercase text-light-outline">
                  PROPERTIES
                </span>
                <div className="flex flex-col divide-y divide-light-outline-variant">
                  <div className="py-gutter-xs flex items-center justify-between">
                    <span className="font-body text-body-sm text-light-outline">Manufacturer</span>
                    <span className="font-mono text-mono-sm text-light-on-surface">
                      {selected.manufacturer}
                    </span>
                  </div>
                  <div className="py-gutter-xs flex items-center justify-between">
                    <span className="font-body text-body-sm text-light-outline">Rating</span>
                    <span className="font-mono text-mono-sm text-light-on-surface">
                      {selected.fireRating}
                    </span>
                  </div>
                  <div className="py-gutter-xs flex items-center justify-between">
                    <span className="font-body text-body-sm text-light-outline">Performance</span>
                    <span className="font-mono text-mono-sm text-light-on-surface">
                      {selected.uValue || selected.loadCapacity || 'Verified Spec'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="pt-gutter-sm flex flex-col gap-gutter-sm">
                <button
                  type="button"
                  onClick={() => {
                    stageComponent(selected);
                    setAddedToast(true);
                  }}
                  className="w-full inline-flex items-center justify-center gap-gutter-xs px-gutter-lg py-gutter-sm bg-light-primary text-light-on-primary rounded-sm border border-light-primary hover:bg-navy-20 transition-colors duration-state-change cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[18px]">add_box</span>
                  <span className="font-label text-label-lg uppercase">Add to Project</span>
                </button>
                {addedToast && (
                  <div className="flex flex-col items-center gap-gutter-xs">
                    <p className="font-mono text-mono-sm text-success text-center">
                      Component staged for placement in active workspace.
                    </p>
                    <button
                      type="button"
                      onClick={() => navigate('studio-2d')}
                      className="font-label text-label-sm uppercase text-bronze-40 underline cursor-pointer"
                    >
                      Place in 2D Studio →
                    </button>
                  </div>
                )}
              </div>
            </div>
          </aside>
        )}
      </div>
      </div>
    </AppShell>
  );
};
