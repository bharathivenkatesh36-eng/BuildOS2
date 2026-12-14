import React, { useState } from 'react';
import { useBuildOS } from '../../context/BuildOSContext';
import { IMAGES } from '../../data/mockData';

const STEPS = [
  'Project Details',
  'Site Information',
  'Building Config',
  'Project Team',
  'Existing Files',
  'Review & Create',
];

export const CreateProjectScreen: React.FC = () => {
  const { navigate, addProject } = useBuildOS();

  const [step, setStep] = useState(1);
  const [name, setName] = useState('');
  const [desc, setDesc] = useState('');
  const [category, setCategory] = useState<'Residential' | 'Commercial' | 'Institutional'>(
    'Residential'
  );
  const [siteDims, setSiteDims] = useState('');
  const [siteArea, setSiteArea] = useState('');
  const [location, setLocation] = useState('');
  const [plotShape, setPlotShape] = useState('');
  const [floors, setFloors] = useState('2');
  const [bldgArea, setBldgArea] = useState('6,400 sq ft');
  const [orientation, setOrientation] = useState('South');

  const [teamEmail, setTeamEmail] = useState('');
  const [teamRole, setTeamRole] = useState('Lead Architect');
  const [team, setTeam] = useState<{ email: string; role: string }[]>([]);
  const [files, setFiles] = useState<{ name: string; kind: string }[]>([]);

  const handleAddTeam = () => {
    if (!teamEmail.trim() || !teamEmail.includes('@')) return;
    setTeam((prev) => [...prev, { email: teamEmail.trim(), role: teamRole }]);
    setTeamEmail('');
  };

  const handleFileUpload = (kind: string) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFiles((prev) => [...prev, { name: file.name, kind }]);
  };

  const handleNextOrCreate = () => {
    if (step < 6) {
      setStep((s) => s + 1);
      return;
    }
    const cleanName = name.trim() || 'Sonoran Horizon Residence';
    const numericArea = parseInt(bldgArea.replace(/[^0-9]/g, ''), 10) || 6400;
    const numericFloors = parseInt(floors, 10) || 2;
    addProject({
      id: `PRJ-${Date.now().toString().slice(-4)}`,
      name: cleanName,
      type: category === 'Residential' ? 'Luxury Residential' : `${category} Architecture`,
      location: location.trim() || 'Scottsdale, AZ',
      areaSqFt: numericArea,
      floors: numericFloors,
      revision: 'REV 01.0',
      lastUpdated: 'Just now',
      status: 'Active',
      image:
        category === 'Commercial'
          ? IMAGES.showcase_commercial_atrium
          : IMAGES.portfolio_pavilion,
      clashFreePct: 100,
      units: 'Metric (mm / m)',
      isEmptyModel: files.length === 0,
    });
    navigate('project-overview');
  };

  return (
    <div className="min-h-screen flex flex-col bg-light-surface-variant text-light-on-surface">
      {/* Header */}
      <header className="bg-light-primary text-light-on-primary border-b border-navy-20 h-16 px-gutter-lg lg:px-page-margin flex items-center justify-between gap-gutter-md">
        <div className="flex items-center gap-gutter-md">
          <button
            type="button"
            onClick={() => navigate('dashboard')}
            className="inline-flex items-center gap-gutter-xs text-warm-ivory hover:text-white cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">arrow_back</span>
            <span className="font-label text-label-md uppercase">Dashboard</span>
          </button>
          <span className="text-navy-20">|</span>
          <div className="flex items-center gap-gutter-sm">
            <span className="w-5 h-5 border border-muted-bronze flex items-center justify-center rounded-xs">
              <span className="w-2 h-2 bg-muted-bronze block" />
            </span>
            <span className="font-display text-title-lg tracking-wider uppercase text-white">
              BUILDOS
            </span>
          </div>
        </div>
        <span className="font-mono text-mono-sm text-bronze-80 uppercase tabular-nums">
          NEW PROJECT SETUP
        </span>
      </header>

      {/* 6-Step Horizontal Stepper Bar */}
      <div className="bg-light-surface-container-lowest border-b border-light-outline-variant">
        <div className="max-w-[1360px] mx-auto px-gutter-lg lg:px-page-margin py-gutter-md">
          <nav
            aria-label="Project creation steps"
            className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-gutter-sm"
          >
            {STEPS.map((label, idx) => {
              const num = idx + 1;
              const active = num === step;
              return (
                <button
                  key={label}
                  type="button"
                  onClick={() => setStep(num)}
                  className={`text-left p-gutter-sm border-b-2 flex flex-col gap-gutter-xs cursor-pointer ${
                    active ? 'border-light-primary' : 'border-transparent'
                  }`}
                >
                  <span
                    className={`font-mono text-mono-sm ${
                      active ? 'text-bronze-40' : 'text-light-outline'
                    }`}
                  >
                    0{num}
                  </span>
                  <span
                    className={`font-label text-label-sm uppercase ${
                      active ? 'text-light-on-surface' : 'text-light-outline'
                    }`}
                  >
                    {label}
                  </span>
                </button>
              );
            })}
          </nav>
        </div>
      </div>

      {/* Main Content */}
      <main className="flex-1 max-w-[1360px] w-full mx-auto px-gutter-lg lg:px-page-margin py-gutter-xl">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-start">
          {/* Left 8 Cols */}
          <div className="lg:col-span-8 bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-lg lg:p-gutter-xl flex flex-col gap-gutter-xl">
            {step === 1 && (
              <section className="flex flex-col gap-gutter-lg">
                <div className="border-b border-light-outline-variant pb-gutter-md flex flex-col gap-gutter-xs">
                  <span className="font-mono text-mono-sm text-bronze-40 uppercase">
                    STEP 01 · PROJECT DETAILS
                  </span>
                  <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-light-on-surface">
                    Define Your Building Project
                  </h1>
                  <p className="font-body text-body-md text-light-on-surface-variant">
                    Enter the project title, architectural brief, and primary building
                    classification.
                  </p>
                </div>

                <div className="flex flex-col gap-gutter-md">
                  <label className="flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-md uppercase text-light-on-surface">
                      Project name <span className="text-bronze-40">*</span>
                    </span>
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Enter project name"
                      className="w-full px-gutter-md py-gutter-sm bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
                    />
                  </label>

                  <label className="flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-md uppercase text-light-on-surface">
                      Description
                    </span>
                    <textarea
                      rows={3}
                      value={desc}
                      onChange={(e) => setDesc(e.target.value)}
                      placeholder="Outline the architectural scope, design intent, or key deliverables"
                      className="w-full px-gutter-md py-gutter-sm bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
                    />
                  </label>

                  <div className="flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-md uppercase text-light-on-surface">
                      Building category
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-sm">
                      {[
                        {
                          key: 'Residential' as const,
                          icon: 'home',
                          sub: 'Private residences & estates',
                        },
                        {
                          key: 'Commercial' as const,
                          icon: 'business',
                          sub: 'Offices, hospitality & retail',
                        },
                        {
                          key: 'Institutional' as const,
                          icon: 'account_balance',
                          sub: 'Cultural, civic & academic',
                        },
                      ].map((cat) => {
                        const active = category === cat.key;
                        return (
                          <button
                            key={cat.key}
                            type="button"
                            onClick={() => setCategory(cat.key)}
                            className={`text-left p-gutter-md rounded-xs border flex flex-col gap-gutter-xs cursor-pointer ${
                              active
                                ? 'bg-light-surface-container border-muted-bronze'
                                : 'bg-light-surface-container-low border-light-outline-variant hover:border-light-primary'
                            }`}
                          >
                            <span className="material-symbols-outlined text-[20px] text-light-on-surface">
                              {cat.icon}
                            </span>
                            <span className="font-body text-title-sm text-light-on-surface">
                              {cat.key}
                            </span>
                            <span className="font-body text-body-sm text-light-outline">
                              {cat.sub}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </section>
            )}

            {step === 2 && (
              <section className="flex flex-col gap-gutter-lg">
                <div className="border-b border-light-outline-variant pb-gutter-md flex flex-col gap-gutter-xs">
                  <span className="font-mono text-mono-sm text-bronze-40 uppercase">
                    STEP 02 · SITE INFORMATION
                  </span>
                  <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-light-on-surface">
                    Site Parameters
                  </h1>
                  <p className="font-body text-body-md text-light-on-surface-variant">
                    Record surveyed parcel dimensions, total site area, location, and plot geometry.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
                  <label className="flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-md uppercase text-light-on-surface">
                      Site dimensions
                    </span>
                    <input
                      type="text"
                      value={siteDims}
                      onChange={(e) => setSiteDims(e.target.value)}
                      placeholder="48m × 62m"
                      className="w-full px-gutter-md py-gutter-sm bg-light-surface-container-low border border-light-outline-variant rounded-xs font-mono text-mono-md text-light-on-surface focus:border-light-primary focus:outline-none"
                    />
                  </label>
                  <label className="flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-md uppercase text-light-on-surface">
                      Site area
                    </span>
                    <input
                      type="text"
                      value={siteArea}
                      onChange={(e) => setSiteArea(e.target.value)}
                      placeholder="2,976 sq m"
                      className="w-full px-gutter-md py-gutter-sm bg-light-surface-container-low border border-light-outline-variant rounded-xs font-mono text-mono-md text-light-on-surface focus:border-light-primary focus:outline-none"
                    />
                  </label>
                  <label className="flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-md uppercase text-light-on-surface">
                      Location
                    </span>
                    <input
                      type="text"
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      placeholder="Scottsdale, AZ"
                      className="w-full px-gutter-md py-gutter-sm bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
                    />
                  </label>
                  <label className="flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-md uppercase text-light-on-surface">
                      Plot shape
                    </span>
                    <select
                      value={plotShape}
                      onChange={(e) => setPlotShape(e.target.value)}
                      className="w-full px-gutter-md py-gutter-sm bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
                    >
                      <option value="">Select plot shape</option>
                      <option value="Rectangular">Rectangular</option>
                      <option value="Corner / L-Shaped">Corner / L-Shaped</option>
                      <option value="Irregular / Sloped">Irregular / Sloped</option>
                      <option value="Custom Survey">Custom Survey</option>
                    </select>
                  </label>
                </div>
              </section>
            )}

            {step === 3 && (
              <section className="flex flex-col gap-gutter-lg">
                <div className="border-b border-light-outline-variant pb-gutter-md flex flex-col gap-gutter-xs">
                  <span className="font-mono text-mono-sm text-bronze-40 uppercase">
                    STEP 03 · BUILDING CONFIGURATION
                  </span>
                  <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-light-on-surface">
                    Spatial &amp; Massing Setup
                  </h1>
                  <p className="font-body text-body-md text-light-on-surface-variant">
                    Specify floor count, target gross building area, and primary solar orientation.
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
                  <label className="flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-md uppercase text-light-on-surface">
                      Number of floors
                    </span>
                    <input
                      type="number"
                      min={1}
                      value={floors}
                      onChange={(e) => setFloors(e.target.value)}
                      className="w-full px-gutter-md py-gutter-sm bg-light-surface-container-low border border-light-outline-variant rounded-xs font-mono text-mono-md text-light-on-surface focus:border-light-primary focus:outline-none"
                    />
                  </label>
                  <label className="flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-md uppercase text-light-on-surface">
                      Estimated building area
                    </span>
                    <input
                      type="text"
                      value={bldgArea}
                      onChange={(e) => setBldgArea(e.target.value)}
                      className="w-full px-gutter-md py-gutter-sm bg-light-surface-container-low border border-light-outline-variant rounded-xs font-mono text-mono-md text-light-on-surface focus:border-light-primary focus:outline-none"
                    />
                  </label>
                </div>
                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md uppercase text-light-on-surface">
                    Building orientation
                  </span>
                  <select
                    value={orientation}
                    onChange={(e) => setOrientation(e.target.value)}
                    className="w-full px-gutter-md py-gutter-sm bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
                  >
                    <option value="North">North Facing</option>
                    <option value="South">South Facing</option>
                    <option value="East">East Facing</option>
                    <option value="West">West Facing</option>
                    <option value="Solar Optimized">Solar Axis Optimized</option>
                  </select>
                </label>
              </section>
            )}

            {step === 4 && (
              <section className="flex flex-col gap-gutter-lg">
                <div className="border-b border-light-outline-variant pb-gutter-md flex flex-col gap-gutter-xs">
                  <span className="font-mono text-mono-sm text-bronze-40 uppercase">
                    STEP 04 · PROJECT TEAM
                  </span>
                  <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-light-on-surface">
                    Assign Architects &amp; Engineers
                  </h1>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-gutter-sm items-end">
                  <label className="sm:col-span-6 flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-md uppercase text-light-on-surface">
                      Collaborator email
                    </span>
                    <input
                      type="email"
                      value={teamEmail}
                      onChange={(e) => setTeamEmail(e.target.value)}
                      placeholder="elena@vancepartners.arch"
                      className="w-full px-gutter-md py-gutter-sm bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-md"
                    />
                  </label>
                  <label className="sm:col-span-4 flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-md uppercase text-light-on-surface">
                      Assign role
                    </span>
                    <select
                      value={teamRole}
                      onChange={(e) => setTeamRole(e.target.value)}
                      className="w-full px-gutter-md py-gutter-sm bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-md"
                    >
                      <option>Lead Architect</option>
                      <option>Structural Engineer</option>
                      <option>Electrical Engineer</option>
                      <option>Plumbing / MEP Engineer</option>
                      <option>Interior Designer</option>
                      <option>Project Manager</option>
                    </select>
                  </label>
                  <div className="sm:col-span-2">
                    <button
                      type="button"
                      onClick={handleAddTeam}
                      className="w-full px-gutter-md py-gutter-sm bg-light-primary text-white rounded-sm hover:bg-navy-20 font-label text-label-md uppercase cursor-pointer"
                    >
                      Add
                    </button>
                  </div>
                </div>
                {team.length === 0 ? (
                  <div className="p-gutter-lg bg-light-surface-container-low border border-light-outline-variant rounded-xs text-center flex flex-col items-center gap-gutter-xs">
                    <span className="material-symbols-outlined text-[24px] text-light-outline">
                      engineering
                    </span>
                    <p className="font-body text-body-sm text-light-on-surface-variant">
                      No architects or engineers added yet. Add collaborators above or continue.
                    </p>
                  </div>
                ) : (
                  <ul className="border border-light-outline-variant rounded-xs divide-y divide-light-outline-variant">
                    {team.map((m, idx) => (
                      <li key={idx} className="px-gutter-md py-gutter-sm flex items-center justify-between">
                        <span className="font-body text-body-sm text-light-on-surface">{m.email}</span>
                        <span className="font-mono text-mono-sm text-bronze-40">{m.role}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            )}

            {step === 5 && (
              <section className="flex flex-col gap-gutter-lg">
                <div className="border-b border-light-outline-variant pb-gutter-md flex flex-col gap-gutter-xs">
                  <span className="font-mono text-mono-sm text-bronze-40 uppercase">
                    STEP 05 · EXISTING FILES
                  </span>
                  <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-light-on-surface">
                    Import Reference Drawings &amp; Models
                  </h1>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md">
                  {[
                    { kind: 'PDF Document', icon: 'picture_as_pdf', title: 'Upload PDF', sub: 'Surveys, site plans & briefs', accept: '.pdf' },
                    { kind: 'Blueprint Image', icon: 'image', title: 'Blueprint Images', sub: 'PNG, JPG, TIFF scans', accept: 'image/*' },
                    { kind: '3D / CAD Model', icon: 'view_in_ar', title: 'Supported Models', sub: 'IFC, RVT, DWG, DXF', accept: '.ifc,.rvt,.dwg,.dxf' },
                  ].map((u) => (
                    <label
                      key={u.kind}
                      className="cursor-pointer p-gutter-lg bg-light-surface-container-low border border-dashed border-light-outline rounded-xs hover:border-light-primary flex flex-col items-center text-center gap-gutter-sm"
                    >
                      <span className="material-symbols-outlined text-[28px] text-bronze-40">
                        {u.icon}
                      </span>
                      <span className="font-body text-title-sm text-light-on-surface">{u.title}</span>
                      <span className="font-body text-body-sm text-light-outline">{u.sub}</span>
                      <input type="file" accept={u.accept} onChange={handleFileUpload(u.kind)} className="sr-only" />
                    </label>
                  ))}
                </div>
                {files.length === 0 ? (
                  <div className="p-gutter-md bg-light-surface-container-low border border-light-outline-variant rounded-xs text-center">
                    <span className="font-body text-body-sm text-light-outline">
                      No existing files attached yet. You may also import files later inside the
                      workspace.
                    </span>
                  </div>
                ) : (
                  <ul className="border border-light-outline-variant rounded-xs divide-y divide-light-outline-variant">
                    {files.map((f, i) => (
                      <li key={i} className="px-gutter-md py-gutter-sm flex items-center justify-between">
                        <span className="font-body text-body-sm text-light-on-surface">{f.name}</span>
                        <span className="font-mono text-mono-sm text-bronze-40">{f.kind}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            )}

            {step === 6 && (
              <section className="flex flex-col gap-gutter-lg">
                <div className="border-b border-light-outline-variant pb-gutter-md flex flex-col gap-gutter-xs">
                  <span className="font-mono text-mono-sm text-bronze-40 uppercase">
                    STEP 06 · REVIEW &amp; CREATE
                  </span>
                  <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-light-on-surface">
                    Review Project Configuration
                  </h1>
                </div>
                <div className="bg-light-surface-container-low border border-light-outline-variant rounded-xs divide-y divide-light-outline-variant">
                  <div className="p-gutter-md flex items-center justify-between">
                    <span className="font-label text-label-sm uppercase text-light-outline">
                      Project &amp; Category
                    </span>
                    <span className="font-body text-body-md text-light-on-surface">
                      {name.trim() || 'Sonoran Horizon Residence'} ({category})
                    </span>
                  </div>
                  <div className="p-gutter-md flex items-center justify-between">
                    <span className="font-label text-label-sm uppercase text-light-outline">
                      Site &amp; Location
                    </span>
                    <span className="font-mono text-mono-sm text-light-on-surface">
                      {location.trim() || 'Scottsdale, AZ'} · {siteArea.trim() || '—'}
                    </span>
                  </div>
                  <div className="p-gutter-md flex items-center justify-between">
                    <span className="font-label text-label-sm uppercase text-light-outline">
                      Building Configuration
                    </span>
                    <span className="font-mono text-mono-sm text-light-on-surface">
                      {floors} floors · {bldgArea} · {orientation}
                    </span>
                  </div>
                  <div className="p-gutter-md flex items-center justify-between">
                    <span className="font-label text-label-sm uppercase text-light-outline">
                      Assigned Collaborators
                    </span>
                    <span className="font-mono text-mono-sm text-light-on-surface">
                      {team.length} added
                    </span>
                  </div>
                  <div className="p-gutter-md flex items-center justify-between">
                    <span className="font-label text-label-sm uppercase text-light-outline">
                      Reference Files
                    </span>
                    <span className="font-mono text-mono-sm text-light-on-surface">
                      {files.length} attached
                    </span>
                  </div>
                </div>
              </section>
            )}

            {/* Footer nav */}
            <div className="pt-gutter-md border-t border-light-outline-variant flex items-center justify-between gap-gutter-md">
              {step > 1 && (
                <button
                  type="button"
                  onClick={() => setStep((s) => s - 1)}
                  className="inline-flex items-center justify-center gap-gutter-xs px-gutter-lg py-gutter-sm bg-light-surface-container-lowest text-light-on-surface rounded-sm border border-light-outline-variant hover:border-light-primary cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[16px]">arrow_back</span>
                  <span className="font-label text-label-lg uppercase">Back</span>
                </button>
              )}
              <div className="ml-auto">
                <button
                  type="button"
                  onClick={handleNextOrCreate}
                  className="inline-flex items-center justify-center gap-gutter-xs px-gutter-xl py-gutter-sm bg-light-primary text-light-on-primary rounded-sm border border-light-primary hover:bg-navy-20 cursor-pointer"
                >
                  <span className="font-label text-label-lg uppercase">
                    {step === 6 ? 'Create Project' : 'Continue'}
                  </span>
                  <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
                </button>
              </div>
            </div>
          </div>

          {/* Right 4 Cols: Live Summary */}
          <aside className="lg:col-span-4 bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-lg flex flex-col gap-gutter-md">
            <div className="border-b border-light-outline-variant pb-gutter-sm flex items-center justify-between">
              <span className="font-label text-label-md uppercase text-light-on-surface">
                Live Project Summary
              </span>
              <span className="font-mono text-mono-sm text-bronze-40">DRAFT</span>
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm uppercase text-light-outline">
                Project Name
              </span>
              <p className="font-headline text-headline-sm text-light-on-surface">
                {name.trim() || 'Untitled Project'}
              </p>
              <span className="font-mono text-mono-sm text-bronze-40 uppercase">{category}</span>
            </div>

            <div className="border-t border-light-outline-variant pt-gutter-md flex flex-col gap-gutter-sm">
              {[
                ['Location', location.trim() || 'Not specified'],
                ['Site Area', siteArea.trim() || '—'],
                ['Floors', floors || '—'],
                ['Building Area', bldgArea || '—'],
                ['Team', `${team.length} members`],
                ['Files', `${files.length} files`],
              ].map(([k, v]) => (
                <div key={k} className="flex items-center justify-between">
                  <span className="font-body text-body-sm text-light-outline">{k}</span>
                  <span className="font-mono text-mono-sm text-light-on-surface tabular-nums">
                    {v}
                  </span>
                </div>
              ))}
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
};
