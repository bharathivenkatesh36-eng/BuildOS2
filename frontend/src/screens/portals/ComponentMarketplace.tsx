import React, { useState } from 'react';
import { AppShell } from '../../components/AppShell';
import { ImageWithFallback } from '../../components/ImageWithFallback';
import { EmptyStatePanel } from '../../components/UXPrimitives';
import { useBuildOS } from '../../context/BuildOSContext';
import { INITIAL_MARKETPLACE_PRODUCTS } from '../../data/part2Data';
import { BuildingComponentItem, MarketplaceProduct } from '../../types/buildos';

const CATEGORIES = [
  'All',
  'Doors and windows',
  'Furniture',
  'Lighting',
  'Tiles and flooring',
  'Kitchen components',
  'Bathroom fixtures',
  'Building materials',
  'Structural components',
];

const MANUFACTURERS = [
  'All',
  'Schüco',
  'Antolini',
  'Flos Architectural',
  'Boffi',
  'Dornbracht',
  'ArcelorMittal',
];

function mapProductDiscipline(cat: string): BuildingComponentItem['discipline'] {
  if (cat.includes('Structural')) return 'Structural';
  if (cat.includes('Lighting')) return 'Electrical';
  if (cat.includes('Bathroom')) return 'Plumbing';
  if (cat.includes('Furniture') || cat.includes('Kitchen') || cat.includes('Tiles'))
    return 'Interior elements';
  return 'Architectural';
}

export const ComponentMarketplace: React.FC = () => {
  const { navigate, activeProject, stageComponent } = useBuildOS();

  const [products, setProducts] = useState<MarketplaceProduct[]>(INITIAL_MARKETPLACE_PRODUCTS);
  const [selectedId, setSelectedId] = useState<string>('P1');
  const [activeCat, setActiveCat] = useState<string>('All');
  const [brandFilter, setBrandFilter] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [scope, setScope] = useState<'all' | 'saved'>('all');
  const [recentIds, setRecentIds] = useState<string[]>(['P1', 'P2']);
  const [orbitAngle, setOrbitAngle] = useState<'ISO' | 'ELEV'>('ISO');

  const q = searchQuery.trim().toLowerCase();
  const filteredProducts = products.filter((p) => {
    const mc = activeCat === 'All' || p.cat === activeCat;
    const mb = brandFilter === 'All' || p.mfr === brandFilter;
    const ms = scope === 'all' || p.saved;
    const mq =
      !q ||
      p.name.toLowerCase().includes(q) ||
      p.mfr.toLowerCase().includes(q) ||
      p.spec.toLowerCase().includes(q);
    return mc && mb && ms && mq;
  });

  const savedCount = products.filter((p) => p.saved).length;
  const activeProduct = products.find((p) => p.id === selectedId) || products[0];

  function selectProduct(id: string) {
    setSelectedId(id);
    setRecentIds((prev) => [id, ...prev.filter((x) => x !== id)].slice(0, 4));
  }

  function toggleSaved(id: string) {
    setProducts((prev) => prev.map((p) => (p.id === id ? { ...p, saved: !p.saved } : p)));
  }

  function addToProject(prod: MarketplaceProduct) {
    selectProduct(prod.id);
    setProducts((prev) =>
      prev.map((p) => (p.id === prod.id ? { ...p, addedToProject: true } : p))
    );
    stageComponent({
      id: `MKT-${prod.id}`,
      code: `MKT-${prod.id}`,
      name: prod.name,
      discipline: mapProductDiscipline(prod.cat),
      category: prod.cat,
      dimensions: prod.dim,
      material: prod.mat,
      manufacturer: prod.mfr,
      fireRating: prod.spec,
    });
  }

  return (
    <AppShell fullBleed>
      <div className="flex-1 flex flex-col bg-light-surface text-light-on-surface">
        {/* Sub-header banner with Future Expansion indicator */}
        <div className="bg-light-primary text-light-on-primary border-b border-navy-20 px-gutter-md py-gutter-sm flex flex-wrap items-center justify-between gap-gutter-md">
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <span className="px-2 py-0.5 rounded-xs bg-muted-bronze text-deep-navy font-mono text-[10px] font-semibold uppercase tracking-wider">
              FUTURE EXPANSION MODULE · PROTOTYPE CATALOGUE
            </span>
            <span className="font-body text-title-sm text-white">
              Component &amp; Material Marketplace
            </span>
            <span className="hidden md:inline font-mono text-mono-sm text-bronze-80 tabular-nums">
              ARCHITECTURAL SPEC CATALOGUE · LOD 350
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-gutter-sm">
            <button
              type="button"
              onClick={() => navigate('component-library')}
              className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs bg-navy-20 border border-navy-20 text-warm-ivory hover:text-white rounded-xs font-label text-label-sm uppercase whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                inventory_2
              </span>
              <span>Project Library</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('workspace-3d')}
              className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs bg-light-secondary text-light-on-secondary rounded-xs font-label text-label-sm uppercase whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                view_in_ar
              </span>
              <span>3D Workspace</span>
            </button>
          </div>
        </div>

        {/* Search & Filter Strip */}
        <div className="bg-light-surface-container-lowest border-b border-light-outline-variant px-gutter-md py-gutter-sm flex flex-wrap items-center justify-between gap-gutter-md">
          <div className="flex flex-wrap items-center gap-gutter-sm flex-1">
            <div className="relative flex-1 min-w-[220px] max-w-md">
              <span
                className="material-symbols-outlined text-[16px] text-light-outline absolute left-2.5 top-2.5"
                aria-hidden="true"
              >
                search
              </span>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search components, manufacturers, specs..."
                aria-label="Search components, manufacturers, specs"
                className="w-full pl-8 pr-gutter-sm py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-sm focus:outline-none focus:border-light-primary"
              />
            </div>
            <select
              value={brandFilter}
              onChange={(e) => setBrandFilter(e.target.value)}
              aria-label="Filter by manufacturer"
              className="px-gutter-sm py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-sm focus:outline-none"
            >
              {MANUFACTURERS.map((m) => (
                <option key={m} value={m}>
                  {m === 'All' ? 'All Manufacturers' : m}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-gutter-xs">
            <button
              type="button"
              onClick={() => setScope('all')}
              className={`px-gutter-sm py-gutter-xs rounded-xs font-label text-label-sm uppercase whitespace-nowrap cursor-pointer ${
                scope === 'all'
                  ? 'bg-light-primary text-light-on-primary'
                  : 'bg-light-surface-container-low border border-light-outline-variant text-light-on-surface'
              }`}
            >
              Catalogue
            </button>
            <button
              type="button"
              onClick={() => setScope('saved')}
              className={`px-gutter-sm py-gutter-xs rounded-xs font-label text-label-sm uppercase whitespace-nowrap cursor-pointer ${
                scope === 'saved'
                  ? 'bg-light-primary text-light-on-primary'
                  : 'bg-light-surface-container-low border border-light-outline-variant text-light-on-surface'
              }`}
            >
              Saved ({savedCount})
            </button>
          </div>
        </div>

        <div className="flex-1 grid grid-cols-1 lg:grid-cols-12">
          <aside className="lg:col-span-3 xl:col-span-2 bg-light-surface-container-lowest border-b lg:border-b-0 lg:border-r border-light-outline-variant p-gutter-md flex flex-col gap-gutter-md">
            <div className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm uppercase text-bronze-40">Categories</span>
              <div className="flex flex-col gap-gutter-xs">
                {CATEGORIES.map((cat) => {
                  const active = activeCat === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setActiveCat(cat)}
                      className={`w-full text-left px-gutter-sm py-gutter-xs rounded-xs font-body text-body-sm border cursor-pointer ${
                        active
                          ? 'bg-ivory-95 border-light-secondary text-light-on-surface'
                          : 'bg-light-surface-container-low border-light-outline-variant hover:border-light-secondary text-light-on-surface'
                      }`}
                    >
                      {cat === 'All' ? 'All Categories' : cat}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col gap-gutter-xs border-t border-light-outline-variant pt-gutter-sm">
              <span className="font-label text-label-sm uppercase text-light-outline">
                Recently Viewed
              </span>
              <div className="flex flex-col gap-gutter-xs font-body text-body-sm text-light-on-surface-variant">
                {recentIds.map((rid) => {
                  const prod = products.find((p) => p.id === rid);
                  if (!prod) return null;
                  return (
                    <button
                      key={rid}
                      type="button"
                      onClick={() => selectProduct(rid)}
                      className="w-full text-left px-gutter-xs py-gutter-xs bg-light-surface-container-low border border-light-outline-variant hover:border-light-secondary rounded-xs truncate cursor-pointer"
                    >
                      {prod.name}
                    </button>
                  );
                })}
              </div>
            </div>
          </aside>

          <div className="lg:col-span-5 xl:col-span-6 p-gutter-md bg-light-surface flex flex-col gap-gutter-md">
            <div className="flex items-center justify-between">
              <div>
                <h1 className="font-headline text-headline-sm text-light-on-surface">
                  Architectural Component Catalogue
                </h1>
                <span className="font-mono text-mono-sm text-light-outline tabular-nums">
                  {filteredProducts.length} VERIFIED BIM PRODUCTS
                </span>
              </div>
            </div>

            {filteredProducts.length === 0 ? (
              <EmptyStatePanel
                icon="search_off"
                title="No Matching Products"
                description="No marketplace assemblies match your current category, manufacturer, or search filter."
                actionLabel="Reset Filters"
                onAction={() => {
                  setActiveCat('All');
                  setBrandFilter('All');
                  setScope('all');
                  setSearchQuery('');
                }}
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
                {filteredProducts.map((p) => {
                  const active = p.id === activeProduct.id;
                  return (
                    <article
                      key={p.id}
                      onClick={() => selectProduct(p.id)}
                      className={`cursor-pointer bg-light-surface-container-lowest border rounded-xs overflow-hidden flex flex-col justify-between transition-colors ${
                        active
                          ? 'border-light-secondary'
                          : 'border-light-outline-variant hover:border-light-secondary'
                      }`}
                    >
                      <div>
                        <ImageWithFallback
                          src={p.img}
                          alt={p.name}
                          className="w-full h-36 object-cover block border-b border-light-outline-variant"
                        />
                        <div className="p-gutter-sm flex flex-col gap-gutter-xs">
                          <span className="font-label text-label-sm uppercase text-bronze-40">
                            {p.mfr}
                          </span>
                          <h3 className="font-headline text-title-md text-light-on-surface">
                            {p.name}
                          </h3>
                          <div className="font-mono text-mono-sm text-light-outline tabular-nums">
                            {p.dim}
                          </div>
                          <div className="font-body text-body-sm text-light-on-surface-variant">
                            {p.mat} · {p.spec}
                          </div>
                        </div>
                      </div>
                      <div className="px-gutter-sm pb-gutter-sm pt-gutter-xs flex items-center justify-between gap-gutter-xs border-t border-light-outline-variant bg-light-surface-container-low">
                        <span className="font-mono text-mono-sm text-light-outline">3D + Specs</span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            addToProject(p);
                          }}
                          className={`px-gutter-sm py-gutter-xs rounded-xs font-label text-label-sm uppercase whitespace-nowrap cursor-pointer ${
                            p.addedToProject
                              ? 'bg-success text-on-success'
                              : 'bg-light-primary text-light-on-primary hover:bg-navy-20'
                          }`}
                        >
                          {p.addedToProject ? 'Added' : 'Add to Project'}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>

          <aside className="lg:col-span-4 bg-light-surface-container-lowest border-t lg:border-t-0 lg:border-l border-light-outline-variant p-gutter-md flex flex-col gap-gutter-md">
            <div className="flex items-start justify-between gap-gutter-sm border-b border-light-outline-variant pb-gutter-sm">
              <div>
                <span className="font-label text-label-sm uppercase text-bronze-40 block">
                  {activeProduct.mfr.toUpperCase()} · {activeProduct.cat.toUpperCase()}
                </span>
                <h2 className="font-headline text-headline-sm text-light-on-surface text-balance">
                  {activeProduct.name}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => toggleSaved(activeProduct.id)}
                aria-label={activeProduct.saved ? 'Remove from saved' : 'Save component'}
                className={`p-gutter-xs border rounded-xs cursor-pointer ${
                  activeProduct.saved
                    ? 'border-light-secondary bg-ivory-95 text-bronze-40'
                    : 'border-light-outline-variant text-light-outline hover:border-light-secondary'
                }`}
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  {activeProduct.saved ? 'bookmark' : 'bookmark_border'}
                </span>
              </button>
            </div>

            <div className="border border-light-outline-variant rounded-xs overflow-hidden bg-light-surface-container-low">
              <div className="px-gutter-sm py-gutter-xs bg-light-primary text-light-on-primary flex items-center justify-between">
                <span className="font-mono text-mono-sm text-bronze-80">
                  3D COMPONENT PREVIEW · BIM LOD 350
                </span>
                <button
                  type="button"
                  onClick={() => setOrbitAngle((a) => (a === 'ISO' ? 'ELEV' : 'ISO'))}
                  className="font-mono text-mono-sm text-warm-ivory hover:text-white cursor-pointer"
                >
                  {orbitAngle === 'ISO' ? 'ORBIT' : 'ELEVATION'}
                </button>
              </div>
              <ImageWithFallback
                src={activeProduct.img}
                alt={`${activeProduct.name} 3D Component Preview`}
                className={`w-full h-48 object-cover block transition-transform duration-300 ${
                  orbitAngle === 'ELEV' ? 'scale-105' : 'scale-100'
                }`}
              />
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm uppercase text-light-outline">
                Product Information
              </span>
              <p className="font-body text-body-sm text-light-on-surface-variant text-pretty">
                {activeProduct.info}
              </p>
            </div>

            <div className="border border-light-outline-variant rounded-xs overflow-hidden">
              <div className="px-gutter-sm py-gutter-xs bg-light-surface-container-low border-b border-light-outline-variant font-label text-label-sm uppercase text-light-on-surface">
                Technical Specifications
              </div>
              <div className="divide-y divide-light-outline-variant font-body text-body-sm">
                <div className="px-gutter-sm py-gutter-xs flex justify-between gap-2">
                  <span className="text-light-outline">Dimensions</span>
                  <span className="font-mono text-mono-sm tabular-nums">{activeProduct.dim}</span>
                </div>
                <div className="px-gutter-sm py-gutter-xs flex justify-between gap-2">
                  <span className="text-light-outline">Material</span>
                  <span className="text-light-on-surface">{activeProduct.mat}</span>
                </div>
                <div className="px-gutter-sm py-gutter-xs flex justify-between gap-2">
                  <span className="text-light-outline">Specs</span>
                  <span className="font-mono text-mono-sm">{activeProduct.spec}</span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => addToProject(activeProduct)}
              className={`w-full inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-sm rounded-xs font-label text-label-md uppercase transition-colors cursor-pointer ${
                activeProduct.addedToProject
                  ? 'bg-success text-on-success'
                  : 'bg-light-primary text-light-on-primary hover:bg-navy-20'
              }`}
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                {activeProduct.addedToProject ? 'check_circle' : 'add_box'}
              </span>
              <span>
                {activeProduct.addedToProject
                  ? `Staged for ${activeProject.revision}`
                  : `Add to Project (${activeProject.revision})`}
              </span>
            </button>
          </aside>
        </div>
      </div>
    </AppShell>
  );
};
