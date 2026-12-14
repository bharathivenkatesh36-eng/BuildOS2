import React, { FormEvent, useRef, useState } from 'react';
import { AppShell } from '../../components/AppShell';
import { ImageWithFallback } from '../../components/ImageWithFallback';
import { useBuildOS } from '../../context/BuildOSContext';
import { PART2_IMAGES } from '../../data/part2Data';

const ROOMS_BY_FLOOR = {
  L1: {
    caption: 'Showing Level 01 · Living Pavilion, Open Kitchen & Courtyard',
    cards: [
      {
        name: 'Great Room',
        desc: 'Honed travertine floor, 12 ft ceiling, courtyard glazing',
        dim: "24' × 32'",
      },
      {
        name: 'Open Kitchen & Dining',
        desc: 'Expanded island layout with desert terrace sightline',
        dim: "18' × 26'",
      },
      {
        name: 'Private Study',
        desc: 'Acoustic oak paneling and north-facing clerestory',
        dim: "14' × 16'",
      },
    ],
  },
  L2: {
    caption: 'Showing Level 02 · Primary Suite, Terrace & Guest Wing',
    cards: [
      {
        name: 'Primary Suite',
        desc: 'Corner desert view with private shaded terrace',
        dim: "20' × 22'",
      },
      {
        name: 'Guest Bedroom 01',
        desc: 'En-suite bath and built-in walnut wardrobe',
        dim: "14' × 15'",
      },
      {
        name: 'Upper Gallery',
        desc: 'Overlooks Great Room double-height volume',
        dim: "10' × 24'",
      },
    ],
  },
};

export const CustomerPortal: React.FC = () => {
  const { activeProject, activeRole, navigate } = useBuildOS();

  const [activeNav, setActiveNav] = useState<string>('overview');
  const [floor, setFloor] = useState<'L1' | 'L2'>('L1');
  const [approved, setApproved] = useState(false);
  const [comments, setComments] = useState([
    {
      id: 'C1',
      header: 'Elena Vance, AIA · Studio Principal',
      time: '18m ago',
      text: 'We removed the kitchen partition as discussed and added honed travertine flooring across the Great Room.',
      isClient: false,
    },
  ]);
  const [selectedRoom, setSelectedRoom] = useState('Great Room');
  const [commentType, setCommentType] = useState('General Comment');
  const [commentInput, setCommentInput] = useState('');
  const [docNotice, setDocNotice] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const floorInfo = ROOMS_BY_FLOOR[floor];

  function jumpTo(id: string) {
    setActiveNav(id);
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function handleRequestChanges() {
    setCommentType('Modification Request');
    jumpTo('comments');
    setTimeout(() => inputRef.current?.focus(), 100);
  }

  function handleSubmitComment(e: FormEvent) {
    e.preventDefault();
    const val = commentInput.trim();
    if (!val) return;
    setComments((prev) => [
      ...prev,
      {
        id: `C-${Date.now()}`,
        header: `Marcus & Claire · ${selectedRoom} (${commentType})`,
        time: 'Just now',
        text: val,
        isClient: true,
      },
    ]);
    setCommentInput('');
  }

  return (
    <AppShell fullBleed>
      <div className="flex-1 flex flex-col bg-light-surface text-light-on-surface">
        {/* Isolated Customer-Facing Navigation Strip */}
        <div className="bg-light-surface-container-lowest border-b border-light-outline-variant px-gutter-lg py-gutter-sm flex flex-wrap items-center justify-between gap-gutter-md">
          <div className="flex items-center gap-gutter-sm">
            <span className="font-mono text-[10px] uppercase px-2 py-0.5 bg-ivory-95 border border-muted-bronze text-bronze-30 rounded-xs">
              CLIENT PORTAL
            </span>
            <span className="font-headline text-title-lg text-light-on-surface">
              {activeProject.name}
            </span>
          </div>

          <nav
            aria-label="Customer Portal Navigation"
            className="flex flex-wrap items-center gap-gutter-md font-body text-body-md"
          >
            {[
              { id: 'overview', label: 'Overview' },
              { id: 'explore-3d', label: '3D View' },
              { id: 'design-updates', label: 'Design Updates' },
              { id: 'comments', label: 'Comments' },
              { id: 'documents', label: 'Documents' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => jumpTo(item.id)}
                className={`pb-1 cursor-pointer whitespace-nowrap ${
                  activeNav === item.id
                    ? 'text-light-primary border-b-2 border-light-secondary font-medium'
                    : 'text-light-outline hover:text-light-on-surface'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>
        </div>

        {/* Hero Section */}
        <section id="overview" className="relative bg-deep-navy">
          <ImageWithFallback
            src={PART2_IMAGES.heroResidenceTwilight}
            alt={`${activeProject.name} Twilight View`}
            className="w-full h-80 md:h-96 object-cover opacity-85 block"
          />
          <div className="bg-deep-navy px-gutter-lg py-gutter-lg border-t border-navy-20">
            <div className="max-w-[1280px] mx-auto grid grid-cols-1 md:grid-cols-12 gap-gutter-md items-center">
              <div className="md:col-span-6">
                <span className="font-label text-label-sm uppercase text-bronze-80 block mb-1">
                  CLIENT DESIGN PORTAL · {activeProject.revision}
                </span>
                <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-white text-balance">
                  Welcome back, Marcus &amp; Claire
                </h1>
                <p className="font-body text-body-md text-warm-ivory text-pretty mt-1">
                  Explore your residence in 3D, review the latest open-kitchen update, and share your
                  approval or feedback with Elena Vance’s studio.
                </p>
              </div>
              <div className="md:col-span-6 grid grid-cols-1 sm:grid-cols-3 gap-gutter-sm">
                <div className="p-gutter-sm bg-navy-20 border border-navy-20 rounded-xs">
                  <span className="font-label text-label-sm uppercase text-bronze-80 block">
                    Project Progress
                  </span>
                  <span className="font-mono text-title-lg text-white tabular-nums">68%</span>
                  <span className="font-body text-body-sm text-warm-ivory block">
                    Design Development
                  </span>
                </div>
                <div className="p-gutter-sm bg-navy-20 border border-navy-20 rounded-xs">
                  <span className="font-label text-label-sm uppercase text-bronze-80 block">
                    Latest Update
                  </span>
                  <span className="font-body text-title-sm text-white block">Open Kitchen</span>
                  <span className="font-body text-body-sm text-warm-ivory block">
                    Updated 18m ago
                  </span>
                </div>
                <div className="p-gutter-sm bg-navy-20 border border-muted-bronze rounded-xs">
                  <span className="font-label text-label-sm uppercase text-bronze-80 block">
                    Pending Approval
                  </span>
                  <span className="font-body text-title-sm text-white block">
                    {approved ? '0 Pending' : '1 Design Review'}
                  </span>
                  <span className="font-body text-body-sm text-bronze-80 block">
                    {approved ? `${activeProject.revision} Approved` : `${activeProject.revision} Ready`}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        <div className="max-w-[1280px] w-full mx-auto px-gutter-lg py-gutter-xl flex flex-col gap-gutter-xl">
          <section
            id="explore-3d"
            className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start"
          >
            <div className="lg:col-span-7 bg-light-surface-container-lowest border border-light-outline-variant rounded-xs overflow-hidden">
              <div className="px-gutter-md py-gutter-sm bg-light-surface-container-low border-b border-light-outline-variant flex flex-wrap items-center justify-between gap-gutter-sm">
                <h2 className="font-headline text-headline-sm text-light-on-surface">
                  Explore Your Residence in 3D
                </h2>
                <div className="flex items-center gap-gutter-xs">
                  <button
                    type="button"
                    onClick={() => setFloor('L1')}
                    className={`px-gutter-sm py-gutter-xs rounded-xs font-label text-label-sm uppercase cursor-pointer ${
                      floor === 'L1'
                        ? 'bg-light-primary text-light-on-primary'
                        : 'bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface'
                    }`}
                  >
                    Level 01
                  </button>
                  <button
                    type="button"
                    onClick={() => setFloor('L2')}
                    className={`px-gutter-sm py-gutter-xs rounded-xs font-label text-label-sm uppercase cursor-pointer ${
                      floor === 'L2'
                        ? 'bg-light-primary text-light-on-primary'
                        : 'bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface'
                    }`}
                  >
                    Level 02
                  </button>
                  {activeRole !== 'Customer' && (
                    <button
                      type="button"
                      onClick={() => navigate('workspace-3d')}
                      className="px-gutter-sm py-gutter-xs border border-muted-bronze text-bronze-40 rounded-xs font-label text-label-sm uppercase hover:bg-ivory-95 cursor-pointer"
                    >
                      Open Studio 3D
                    </button>
                  )}
                </div>
              </div>
              <ImageWithFallback
                src={PART2_IMAGES.bim3dCutaway}
                alt="Interactive 3D Residence View"
                className="w-full h-80 object-cover block"
              />
              <div className="px-gutter-md py-gutter-sm bg-light-surface-container-low border-t border-light-outline-variant flex items-center justify-between font-body text-body-sm text-light-outline">
                <span>{floorInfo.caption}</span>
                <span className="font-mono text-mono-sm text-bronze-40 tabular-nums">
                  {activeProject.areaSqFt.toLocaleString()} SQ FT TOTAL
                </span>
              </div>
            </div>

            <div className="lg:col-span-5 flex flex-col gap-gutter-md">
              <div>
                <span className="font-label text-label-sm uppercase text-bronze-40 block">
                  ROOM DETAILS &amp; DIMENSIONS
                </span>
                <h2 className="font-headline text-headline-sm text-light-on-surface">
                  Spaces on This Floor
                </h2>
              </div>

              <div className="flex flex-col gap-gutter-sm">
                {floorInfo.cards.map((card) => (
                  <div
                    key={card.name}
                    className="p-gutter-md bg-light-surface-container-lowest border border-light-outline-variant rounded-xs flex items-center justify-between gap-gutter-sm"
                  >
                    <div>
                      <h3 className="font-body text-title-sm text-light-on-surface">{card.name}</h3>
                      <p className="font-body text-body-sm text-light-outline">{card.desc}</p>
                    </div>
                    <span className="font-mono text-mono-sm text-bronze-40 tabular-nums shrink-0">
                      {card.dim}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </section>

          <section
            id="design-updates"
            className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-lg flex flex-col gap-gutter-md"
          >
            <div className="flex flex-wrap items-center justify-between gap-gutter-md border-b border-light-outline-variant pb-gutter-md">
              <div>
                <span className="font-label text-label-sm uppercase text-bronze-40 block">
                  SUBMITTED FOR YOUR REVIEW
                </span>
                <h2 className="font-headline text-headline-sm text-light-on-surface">
                  Compare Previous &amp; Updated Design
                </h2>
              </div>
              <div className="flex flex-wrap items-center gap-gutter-sm">
                <button
                  type="button"
                  onClick={() => setApproved(true)}
                  className={`inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded-xs font-label text-label-md uppercase cursor-pointer ${
                    approved
                      ? 'bg-success text-on-success'
                      : 'bg-light-primary text-light-on-primary hover:bg-navy-20'
                  }`}
                >
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                    check_circle
                  </span>
                  <span>{approved ? 'Design Approved' : 'Approve Design'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleRequestChanges}
                  className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm bg-light-surface-container-low border border-light-outline-variant hover:border-light-secondary rounded-xs font-label text-label-md uppercase text-light-on-surface cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                    edit_note
                  </span>
                  <span>Request Changes</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
              <div className="border border-light-outline-variant rounded-xs overflow-hidden">
                <ImageWithFallback
                  src={PART2_IMAGES.portfolioInterior}
                  alt="Previous Kitchen Design REV 04.1"
                  className="w-full h-56 object-cover block"
                />
                <div className="p-gutter-md bg-light-surface-container-low">
                  <span className="font-mono text-mono-sm text-light-outline block">
                    PREVIOUS DESIGN · REV 04.1
                  </span>
                  <p className="font-body text-body-sm text-light-on-surface-variant text-pretty">
                    Enclosed kitchen with partial partition wall separating dining area.
                  </p>
                </div>
              </div>
              <div className="border border-light-secondary rounded-xs overflow-hidden">
                <ImageWithFallback
                  src={PART2_IMAGES.heroVillaSunset}
                  alt="Updated Open Kitchen Design REV 04.2"
                  className="w-full h-56 object-cover block"
                />
                <div className="p-gutter-md bg-ivory-95">
                  <span className="font-mono text-mono-sm text-bronze-40 block">
                    UPDATED DESIGN · {activeProject.revision}
                  </span>
                  <p className="font-body text-body-sm text-light-on-surface text-pretty">
                    Open-concept kitchen with limestone island and direct desert terrace view.
                  </p>
                </div>
              </div>
            </div>
          </section>

          <section id="comments" className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg">
            <div className="lg:col-span-7 bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-md">
              <h2 className="font-headline text-headline-sm text-light-on-surface">
                Comments &amp; Modification Requests
              </h2>

              <div className="flex flex-col gap-gutter-sm">
                {comments.map((c) => (
                  <div
                    key={c.id}
                    className={`p-gutter-sm border rounded-xs ${
                      c.isClient
                        ? 'bg-ivory-95 border-light-secondary'
                        : 'bg-light-surface-container-low border-light-outline-variant'
                    }`}
                  >
                    <div className="flex justify-between font-mono text-mono-sm text-bronze-40 mb-1">
                      <span>{c.header}</span>
                      <span>{c.time}</span>
                    </div>
                    <p className="font-body text-body-sm text-light-on-surface text-pretty">
                      {c.text}
                    </p>
                  </div>
                ))}
              </div>

              <form
                onSubmit={handleSubmitComment}
                className="flex flex-col gap-gutter-sm border-t border-light-outline-variant pt-gutter-sm"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
                  <select
                    value={selectedRoom}
                    onChange={(e) => setSelectedRoom(e.target.value)}
                    aria-label="Select room or component"
                    className="px-gutter-sm py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-sm focus:outline-none"
                  >
                    <option>Great Room</option>
                    <option>Open Kitchen &amp; Dining</option>
                    <option>Primary Suite</option>
                    <option>Terrace Glazing</option>
                  </select>
                  <select
                    value={commentType}
                    onChange={(e) => setCommentType(e.target.value)}
                    aria-label="Request type"
                    className="px-gutter-sm py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-sm focus:outline-none"
                  >
                    <option>General Comment</option>
                    <option>Modification Request</option>
                  </select>
                </div>
                <div className="flex gap-gutter-xs">
                  <input
                    ref={inputRef}
                    type="text"
                    value={commentInput}
                    onChange={(e) => setCommentInput(e.target.value)}
                    placeholder="Share feedback on a room or request a change..."
                    aria-label="Share feedback on a room or request a change"
                    className="flex-1 px-gutter-sm py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-sm focus:outline-none focus:border-light-primary"
                  />
                  <button
                    type="submit"
                    className="px-gutter-md py-gutter-xs bg-light-primary text-light-on-primary rounded-xs font-label text-label-sm uppercase cursor-pointer"
                  >
                    Send
                  </button>
                </div>
              </form>
            </div>

            <div id="documents" className="lg:col-span-5 flex flex-col gap-gutter-md">
              <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm">
                <div className="flex items-center justify-between">
                  <h2 className="font-headline text-title-lg text-light-on-surface">
                    Project Documents
                  </h2>
                  {docNotice && (
                    <span className="font-mono text-mono-sm text-success">{docNotice}</span>
                  )}
                </div>
                <div className="flex flex-col divide-y divide-light-outline-variant font-body text-body-sm">
                  <button
                    type="button"
                    onClick={() => setDocNotice(`Opened Floor Plans ${activeProject.revision}`)}
                    className="py-gutter-xs flex items-center justify-between hover:text-bronze-40 cursor-pointer text-left"
                  >
                    <span>Floor Plans — {activeProject.revision}.pdf</span>
                    <span className="font-mono text-mono-sm text-bronze-40">DEC 13</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDocNotice('Opened Material Lookbook')}
                    className="py-gutter-xs flex items-center justify-between hover:text-bronze-40 cursor-pointer text-left"
                  >
                    <span>Material &amp; Finishes Lookbook.pdf</span>
                    <span className="font-mono text-mono-sm text-bronze-40">DEC 10</span>
                  </button>
                </div>
              </div>

              <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex items-center gap-gutter-md">
                <ImageWithFallback
                  src={PART2_IMAGES.avatarElena}
                  alt="Elena Vance, AIA"
                  className="w-12 h-12 rounded-full object-cover border border-light-outline-variant shrink-0"
                />
                <div>
                  <span className="font-label text-label-sm uppercase text-bronze-40 block">
                    Project Team Contact
                  </span>
                  <p className="font-body text-title-sm text-light-on-surface">
                    Elena Vance, AIA · Lead Architect
                  </p>
                  <span className="font-mono text-mono-sm text-light-outline">
                    elena@buildos.studio · (480) 555-0194
                  </span>
                </div>
              </div>
            </div>
          </section>
        </div>
      </div>
    </AppShell>
  );
};
