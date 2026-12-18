import React, { useEffect, useState } from 'react';
import { useBuildOS } from '../context/BuildOSContext';
import { SCREEN_CATALOG } from '../data/mockData';
import { ScreenRoute } from '../types/buildos';

export const BrandLogo: React.FC<{
  compact?: boolean;
  onClick?: () => void;
}> = ({ compact = false, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className="flex items-center gap-gutter-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-muted-bronze shrink-0 cursor-pointer"
  >
    <span
      className={`${
        compact ? 'w-5 h-5' : 'w-6 h-6'
      } border border-muted-bronze flex items-center justify-center rounded-xs shrink-0`}
    >
      <span
        className={`${compact ? 'w-2 h-2' : 'w-2.5 h-2.5'} bg-muted-bronze block`}
      />
    </span>
    <span
      className={`font-display ${
        compact ? 'text-title-lg tracking-wider' : 'text-headline-sm tracking-widest'
      } uppercase text-white whitespace-nowrap`}
    >
      BUILDOS
    </span>
  </button>
);

export const PublicHeader: React.FC<{
  transparentOverHero?: boolean;
  activeNav?: ScreenRoute;
}> = ({ transparentOverHero = false, activeNav }) => {
  const { navigate, route } = useBuildOS();
  const [scrolled, setScrolled] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      setScrolled(y > 40);
      const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
      setScrollProgress(maxScroll > 0 ? Math.min(1, Math.max(0, y / maxScroll)) : 0);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const isSolid = !transparentOverHero || scrolled || mobileMenuOpen;

  const navItems: { label: string; target: ScreenRoute; scrollToPlatform?: boolean }[] = [
    { label: 'Home', target: 'landing' },
    { label: 'Showcase', target: 'showcase' },
    { label: 'Platform', target: 'landing', scrollToPlatform: true },
    { label: 'About Us', target: 'editorial' },
    { label: 'Contact', target: 'contact' },
  ];

  const handlePublicNav = (item: { target: ScreenRoute; scrollToPlatform?: boolean }) => {
    navigate(item.target);
    if (item.scrollToPlatform) {
      setTimeout(() => {
        const el =
          document.getElementById('platform') ||
          document.getElementById('platform-section') ||
          document.querySelector('main section:nth-of-type(3)');
        el?.scrollIntoView({ behavior: 'smooth' });
      }, 80);
    }
  };

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-40 transition-all duration-300 no-print ${
        isSolid
          ? 'bg-deep-navy/88 backdrop-blur-md text-white border-b border-navy-20 shadow-sm'
          : 'bg-transparent text-white'
      }`}
    >
      <div className="max-w-[1360px] mx-auto px-gutter-lg lg:px-page-margin h-20 flex items-center justify-between gap-gutter-lg">
        <BrandLogo onClick={() => navigate('landing')} />

        <nav aria-label="Primary navigation" className="hidden lg:flex items-center gap-gutter-xl">
          {navItems.map((item) => {
            const active =
              !item.scrollToPlatform && (activeNav || route) === item.target;
            return (
              <button
                key={item.label}
                type="button"
                onClick={() => handlePublicNav(item)}
                className={`font-label text-label-md uppercase whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-state-change ${
                  active ? 'text-muted-bronze' : 'text-warm-ivory hover:text-muted-bronze'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-gutter-md shrink-0">
          <button
            type="button"
            onClick={() => navigate('signin')}
            className="hidden sm:inline-flex items-center justify-center px-gutter-sm py-gutter-xs text-warm-ivory hover:text-bronze-80 underline-offset-4 hover:underline transition-colors duration-state-change whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span className="font-label text-label-md uppercase">Sign In</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('create-account')}
            className="inline-flex items-center justify-center px-gutter-lg py-gutter-sm bg-light-secondary text-light-on-secondary rounded-sm border border-light-secondary hover:bg-bronze-80 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white transition-colors duration-state-change whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span className="font-label text-label-lg uppercase">Get Started</span>
          </button>
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="Toggle mobile navigation"
            className="lg:hidden inline-flex items-center justify-center w-9 h-9 border border-warm-ivory/30 rounded-xs text-white"
          >
            <span className="material-symbols-outlined text-[20px]">
              {mobileMenuOpen ? 'close' : 'menu'}
            </span>
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <div className="lg:hidden bg-light-primary border-t border-navy-20 px-gutter-lg py-gutter-md flex flex-col gap-gutter-sm">
          {navItems.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                handlePublicNav(item);
              }}
              className="text-left py-gutter-xs font-label text-label-md uppercase text-warm-ivory hover:text-bronze-80"
            >
              {item.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              navigate('signin');
            }}
            className="text-left py-gutter-xs font-label text-label-md uppercase text-bronze-80"
          >
            Sign In
          </button>
        </div>
      )}
      {transparentOverHero && (
        <div
          aria-hidden="true"
          className="absolute bottom-0 left-0 right-0 h-[1.5px] bg-transparent pointer-events-none"
        >
          <div
            className="h-full bg-muted-bronze origin-left transition-transform duration-75 ease-out"
            style={{ transform: `scaleX(${scrollProgress})` }}
          />
        </div>
      )}
    </header>
  );
};

export const PublicFooter: React.FC = () => {
  const { navigate } = useBuildOS();

  return (
    <footer className="bg-light-primary text-light-on-primary border-t border-navy-20 no-print">
      <div className="max-w-[1360px] mx-auto px-gutter-lg lg:px-page-margin py-section">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-gutter-xl pb-gutter-xl border-b border-navy-20">
          <div className="md:col-span-4 flex flex-col gap-gutter-sm">
            <BrandLogo compact onClick={() => navigate('landing')} />
            <p className="font-body text-body-sm text-warm-ivory max-w-xs text-pretty">
              Collaborative building design technology connecting architects, engineers, builders,
              and clients through one shared canonical model.
            </p>
          </div>

          <div className="md:col-span-3 flex flex-col gap-gutter-sm">
            <span className="font-label text-label-sm uppercase text-bronze-80">Platform</span>
            <button
              type="button"
              onClick={() => navigate('studio-2d')}
              className="text-left font-body text-body-sm text-warm-ivory hover:text-white transition-colors duration-state-change cursor-pointer"
            >
              2D Design Studio
            </button>
            <button
              type="button"
              onClick={() => navigate('workspace-3d')}
              className="text-left font-body text-body-sm text-warm-ivory hover:text-white transition-colors duration-state-change cursor-pointer"
            >
              3D Building Workspace
            </button>
            <button
              type="button"
              onClick={() => navigate('engineering')}
              className="text-left font-body text-body-sm text-warm-ivory hover:text-white transition-colors duration-state-change cursor-pointer"
            >
              Engineering &amp; Coordination
            </button>
            <button
              type="button"
              onClick={() => navigate('clash-detection')}
              className="text-left font-body text-body-sm text-warm-ivory hover:text-white transition-colors duration-state-change cursor-pointer"
            >
              Clash Detection Center
            </button>
          </div>

          <div className="md:col-span-3 flex flex-col gap-gutter-sm">
            <span className="font-label text-label-sm uppercase text-bronze-80">Explore</span>
            <button
              type="button"
              onClick={() => navigate('editorial')}
              className="text-left font-body text-body-sm text-warm-ivory hover:text-white transition-colors duration-state-change cursor-pointer"
            >
              About BuildOS
            </button>
            <button
              type="button"
              onClick={() => navigate('showcase')}
              className="text-left font-body text-body-sm text-warm-ivory hover:text-white transition-colors duration-state-change cursor-pointer"
            >
              Product Showcase
            </button>
            <button
              type="button"
              onClick={() => navigate('dashboard')}
              className="text-left font-body text-body-sm text-warm-ivory hover:text-white transition-colors duration-state-change cursor-pointer"
            >
              Studio Dashboard
            </button>
            <button
              type="button"
              onClick={() => navigate('customer-portal')}
              className="text-left font-body text-body-sm text-warm-ivory hover:text-white transition-colors duration-state-change cursor-pointer"
            >
              Customer Portal
            </button>
          </div>

          <div className="md:col-span-2 flex flex-col gap-gutter-sm">
            <span className="font-label text-label-sm uppercase text-bronze-80">Contact</span>
            <span className="font-mono text-mono-sm text-warm-ivory">studio@buildos.arch</span>
            <span className="font-body text-body-sm text-warm-ivory">Scottsdale · Zurich</span>
            <div className="flex items-center gap-gutter-md pt-gutter-xs">
              <button
                type="button"
                onClick={() => navigate('contact')}
                className="font-label text-label-sm uppercase text-bronze-80 hover:text-white transition-colors duration-state-change cursor-pointer"
              >
                Request Demo
              </button>
            </div>
          </div>
        </div>

        <div className="pt-gutter-lg flex flex-col sm:flex-row items-start sm:items-center justify-between gap-gutter-sm text-warm-ivory/75">
          <span className="font-mono text-mono-sm">© 2026 BUILDOS ARCHITECTURAL SYSTEMS INC.</span>
          <span className="font-mono text-mono-sm text-bronze-80">UNIFIED PLATFORM · 22 MODULES</span>
        </div>
      </div>
    </footer>
  );
};

export const ScreenDirectorySwitcher: React.FC = () => {
  const { route, navigate } = useBuildOS();
  const [open, setOpen] = useState(false);

  const current = SCREEN_CATALOG.find((s) => s.route === route);
  const groups: (
    | 'Public Website'
    | 'Auth & Onboarding'
    | 'Design & Engineering'
    | 'Coordination & Management'
    | 'Portals & Admin'
  )[] = [
    'Public Website',
    'Auth & Onboarding',
    'Design & Engineering',
    'Coordination & Management',
    'Portals & Admin',
  ];

  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col items-end gap-gutter-xs no-print">
      {open && (
        <div className="w-80 bg-light-primary text-white border border-muted-bronze rounded-sm shadow-2xl p-gutter-md flex flex-col gap-gutter-sm max-h-[75vh] overflow-y-auto">
          <div className="flex items-center justify-between border-b border-navy-20 pb-gutter-xs">
            <span className="font-label text-label-sm uppercase text-bronze-80">
              BUILDOS Screen Index
            </span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="text-warm-ivory hover:text-white cursor-pointer"
              aria-label="Close screen directory"
            >
              <span className="material-symbols-outlined text-[16px]">close</span>
            </button>
          </div>
          {groups.map((grp) => (
            <div key={grp} className="flex flex-col gap-gutter-xs">
              <span className="font-mono text-mono-sm text-bronze-80/80 uppercase pt-1">
                {grp}
              </span>
              <div className="flex flex-col gap-0.5">
                {SCREEN_CATALOG.filter((s) => s.group === grp).map((item) => {
                  const active = item.route === route;
                  return (
                    <button
                      key={item.route}
                      type="button"
                      onClick={() => {
                        navigate(item.route);
                        setOpen(false);
                      }}
                      className={`text-left px-gutter-sm py-1.5 rounded-xs font-body text-body-sm flex items-center justify-between cursor-pointer transition-colors duration-state-change ${
                        active
                          ? 'bg-muted-bronze text-deep-navy font-medium'
                          : 'text-warm-ivory hover:bg-navy-20'
                      }`}
                    >
                      <span className="truncate">{item.label}</span>
                      {active && (
                        <span className="material-symbols-outlined text-[14px] shrink-0">check</span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex items-center gap-gutter-xs px-gutter-sm py-1.5 bg-deep-navy text-warm-ivory border border-muted-bronze rounded-sm shadow-lg hover:bg-navy-20 transition-colors duration-state-change cursor-pointer"
        aria-label="Switch screen view"
      >
        <span className="material-symbols-outlined text-[15px] text-bronze-80">grid_view</span>
        <span className="font-mono text-mono-sm uppercase whitespace-nowrap">
          {current?.label || 'Screens'}
        </span>
        <span className="material-symbols-outlined text-[15px]">
          {open ? 'expand_more' : 'expand_less'}
        </span>
      </button>
    </div>
  );
};
