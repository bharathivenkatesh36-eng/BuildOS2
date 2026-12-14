import React, { useState } from 'react';
import { useBuildOS } from '../../context/BuildOSContext';
import { IMAGES } from '../../data/mockData';
import { ImageWithFallback } from '../../components/ImageWithFallback';

const STEP_LABELS = [
  'WELCOME',
  'PERSONAL PROFILE',
  'PROFESSIONAL ROLE',
  'ORGANIZATION',
  'INVITE TEAM',
  'PREFERENCES',
  'CONFIRMATION',
];

const ROLES = [
  { label: 'Architect', icon: 'architecture' },
  { label: 'Structural engineer', icon: 'foundation' },
  { label: 'Electrical engineer', icon: 'bolt' },
  { label: 'Plumbing engineer', icon: 'plumbing' },
  { label: 'Interior designer', icon: 'chair' },
  { label: 'Project manager', icon: 'assignment' },
  { label: 'Customer', icon: 'home' },
  { label: 'Other', icon: 'more_horiz' },
];

export const OnboardingScreen: React.FC = () => {
  const { navigate, user, updateUser, setActiveRole } = useBuildOS();

  const [step, setStep] = useState(1);
  const [name, setName] = useState(user.name || 'Marcus Vance');
  const [jobTitle, setJobTitle] = useState('Senior Project Architect');
  const [photoPreview, setPhotoPreview] = useState<string | undefined>(user.photoDataUrl);
  const [selectedRole, setSelectedRole] = useState('Architect');
  const [orgMode, setOrgMode] = useState<'create' | 'join' | 'skip'>('create');
  const [orgName, setOrgName] = useState(user.studio || 'Vance Architectural Partners');
  const [inviteCode, setInviteCode] = useState('');
  const [inviteInput, setInviteInput] = useState('');
  const [invites, setInvites] = useState<string[]>([]);
  const [units, setUnits] = useState<'Metric (mm)' | 'Imperial (ft-in)'>('Metric (mm)');
  const [defaultView, setDefaultView] = useState<
    '3D Building Workspace' | '2D Design Studio' | 'Coordination Clash Log'
  >('3D Building Workspace');
  const [error, setError] = useState<string | null>(null);

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setPhotoPreview(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleAddInvite = () => {
    const val = inviteInput.trim();
    if (!val || !val.includes('@')) {
      setError('Enter a valid collaborator email address before adding.');
      return;
    }
    setError(null);
    setInvites((prev) => [...prev, val]);
    setInviteInput('');
  };

  const handleContinue = () => {
    if (step === 2 && !name.trim()) {
      setError('Please enter your full name to continue.');
      return;
    }
    setError(null);
    if (step < 7) {
      setStep((s) => s + 1);
    } else {
      const mappedRole =
        selectedRole === 'Structural engineer'
          ? 'Structural Engineer'
          : selectedRole === 'Electrical engineer' || selectedRole === 'Plumbing engineer'
          ? 'MEP Engineer'
          : selectedRole === 'Interior designer'
          ? 'Interior Designer'
          : selectedRole === 'Project manager'
          ? 'Project Administrator'
          : selectedRole === 'Customer'
          ? 'Customer'
          : 'Architect';

      updateUser({
        name: name.trim() || 'Marcus Vance',
        role: jobTitle.trim() || selectedRole,
        studio: orgMode === 'skip' ? 'Personal Sandbox' : orgName.trim() || 'Vance Architectural Partners',
        unitSystem: units === 'Metric (mm)' ? 'metric' : 'imperial',
        defaultView: defaultView === '2D Design Studio' ? '2D' : '3D',
        photoDataUrl: photoPreview,
      });
      setActiveRole(mappedRole);
      if (mappedRole === 'Customer') {
        navigate('customer-portal');
      } else {
        navigate('dashboard');
      }
    }
  };

  const resolvedOrgLabel =
    orgMode === 'skip'
      ? 'Personal Sandbox'
      : orgMode === 'join'
      ? `Studio Code (${inviteCode || 'BLD-2026-X94'})`
      : orgName.trim() || 'Vance Architectural Partners';

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-light-surface-variant">
      {/* Left Side */}
      <aside className="lg:col-span-5 relative bg-light-primary text-white min-h-[300px] lg:min-h-screen flex flex-col justify-between overflow-hidden">
        <ImageWithFallback
          src={IMAGES.portfolio_interior}
          alt="Warm limestone architectural interior with timber ceiling and desert views"
          className="absolute inset-0 w-full h-full object-cover object-center"
          fallbackLabel="STUDIO ONBOARDING"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-navy-10 via-deep-navy/75 to-deep-navy/65" />

        <div className="relative z-10 p-gutter-lg lg:p-gutter-xl flex items-center justify-between">
          <button
            type="button"
            onClick={() => navigate('landing')}
            className="flex items-center gap-gutter-sm cursor-pointer"
          >
            <span className="w-6 h-6 border border-muted-bronze bg-light-primary flex items-center justify-center rounded-xs">
              <span className="w-2.5 h-2.5 bg-muted-bronze block" />
            </span>
            <span className="font-display text-headline-sm tracking-widest uppercase text-white">
              BUILDOS
            </span>
          </button>
          <button
            type="button"
            onClick={() => navigate('dashboard')}
            className="font-label text-label-sm uppercase text-warm-ivory hover:text-bronze-80 cursor-pointer"
          >
            Skip to Dashboard
          </button>
        </div>

        <div className="relative z-10 p-gutter-lg lg:p-gutter-xl flex flex-col gap-gutter-md">
          <span className="font-mono text-mono-sm text-bronze-80 uppercase tracking-widest">
            WORKSPACE SETUP
          </span>
          <h2 className="font-display text-headline-lg-mobile lg:text-headline-lg text-white text-balance">
            Tailored to Your Discipline. Built Around One Model.
          </h2>
          <p className="font-body text-body-md text-warm-ivory text-pretty">
            Configure your profile, discipline role, and studio preferences in under two minutes.
          </p>
        </div>
      </aside>

      {/* Right Side */}
      <main className="lg:col-span-7 bg-light-surface-variant flex flex-col justify-between px-gutter-lg py-gutter-xl lg:px-section">
        <div className="w-full max-w-xl mx-auto flex-1 flex flex-col justify-center gap-gutter-xl">
          {/* Step Progress */}
          <div className="flex flex-col gap-gutter-sm">
            <div className="flex items-center justify-between gap-gutter-sm">
              <span className="font-mono text-mono-sm text-bronze-30 uppercase tabular-nums">
                STEP 0{step} OF 07
              </span>
              <span className="font-label text-label-sm uppercase text-light-outline">
                {STEP_LABELS[step - 1]}
              </span>
            </div>
            <div className="grid grid-cols-7 gap-gutter-xs" role="progressbar" aria-valuenow={step} aria-valuemin={1} aria-valuemax={7}>
              {[1, 2, 3, 4, 5, 6, 7].map((seg) => (
                <div
                  key={seg}
                  className={`h-1 rounded-none transition-colors duration-state-change ${
                    seg <= step ? 'bg-light-primary' : 'bg-light-outline-variant'
                  }`}
                />
              ))}
            </div>
          </div>

          {step === 1 && (
            <section className="flex flex-col gap-gutter-lg">
              <div className="flex flex-col gap-gutter-sm">
                <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-light-on-surface">
                  Welcome to BUILDOS
                </h1>
                <p className="font-body text-body-lg text-light-on-surface-variant text-pretty">
                  Your account is ready. Let us prepare your architectural workspace so your
                  drawings, engineering layers, and collaborators stay aligned from day one.
                </p>
              </div>
              <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs divide-y divide-light-outline-variant">
                {[
                  ['01', 'Set up your personal profile and professional discipline'],
                  ['02', 'Create or join an organization and invite collaborators'],
                  ['03', 'Choose your measurement units and default workspace view'],
                ].map(([num, text]) => (
                  <div key={num} className="p-gutter-md flex items-center gap-gutter-md">
                    <span className="font-mono text-mono-sm text-bronze-40">{num}</span>
                    <span className="font-body text-body-md text-light-on-surface">{text}</span>
                  </div>
                ))}
              </div>
            </section>
          )}

          {step === 2 && (
            <section className="flex flex-col gap-gutter-lg">
              <div className="flex flex-col gap-gutter-xs">
                <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-light-on-surface">
                  Personal profile
                </h1>
                <p className="font-body text-body-md text-light-on-surface-variant">
                  Help teammates recognize you across model comments and revision sign-offs.
                </p>
              </div>
              <div className="flex flex-col gap-gutter-md">
                <div className="flex items-center gap-gutter-md p-gutter-md bg-light-surface-container-lowest border border-light-outline-variant rounded-xs">
                  <div className="w-14 h-14 bg-light-primary text-warm-ivory rounded-full flex items-center justify-center border border-muted-bronze shrink-0 overflow-hidden">
                    {photoPreview ? (
                      <img src={photoPreview} alt="Avatar preview" className="w-full h-full object-cover" />
                    ) : (
                      <span className="material-symbols-outlined text-[24px]">person</span>
                    )}
                  </div>
                  <div className="flex-1 flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-md uppercase text-light-on-surface">
                      Profile picture
                    </span>
                    <span className="font-body text-body-sm text-light-outline">
                      Optional · JPG or PNG up to 5MB
                    </span>
                  </div>
                  <label className="cursor-pointer inline-flex items-center justify-center px-gutter-md py-gutter-xs bg-light-surface-container-low text-light-on-surface rounded-sm border border-light-outline-variant hover:border-light-primary transition-colors duration-state-change">
                    <span className="font-label text-label-md uppercase">Upload Photo</span>
                    <input type="file" accept="image/*" onChange={handlePhotoUpload} className="sr-only" />
                  </label>
                </div>

                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md uppercase text-light-on-surface">
                    Full name <span className="text-bronze-40">*</span>
                  </span>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Marcus Vance"
                    className="w-full px-gutter-md py-gutter-sm bg-light-surface-container-lowest border border-light-outline-variant rounded-xs font-body text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
                  />
                </label>

                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md uppercase text-light-on-surface">
                    Job title
                  </span>
                  <input
                    type="text"
                    value={jobTitle}
                    onChange={(e) => setJobTitle(e.target.value)}
                    placeholder="Senior Project Architect"
                    className="w-full px-gutter-md py-gutter-sm bg-light-surface-container-lowest border border-light-outline-variant rounded-xs font-body text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
                  />
                </label>
              </div>
            </section>
          )}

          {step === 3 && (
            <section className="flex flex-col gap-gutter-lg">
              <div className="flex flex-col gap-gutter-xs">
                <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-light-on-surface">
                  Professional role
                </h1>
                <p className="font-body text-body-md text-light-on-surface-variant">
                  Select your primary building discipline to tailor your default workspace layers.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
                {ROLES.map((r) => {
                  const active = selectedRole === r.label;
                  return (
                    <button
                      key={r.label}
                      type="button"
                      onClick={() => setSelectedRole(r.label)}
                      className={`text-left p-gutter-md rounded-xs border flex items-center justify-between transition-colors duration-state-change cursor-pointer ${
                        active
                          ? 'bg-light-surface-container border-muted-bronze'
                          : 'bg-light-surface-container-lowest border-light-outline-variant hover:border-light-primary'
                      }`}
                    >
                      <span className="font-body text-body-md text-light-on-surface">{r.label}</span>
                      <span
                        className={`material-symbols-outlined text-[18px] ${
                          active ? 'text-bronze-40' : 'text-light-outline'
                        }`}
                      >
                        {r.icon}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {step === 4 && (
            <section className="flex flex-col gap-gutter-lg">
              <div className="flex flex-col gap-gutter-xs">
                <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-light-on-surface">
                  Organization
                </h1>
                <p className="font-body text-body-md text-light-on-surface-variant">
                  Connect your studio or engineering practice to share models and standards.
                </p>
              </div>
              <div className="flex flex-col gap-gutter-sm">
                {[
                  {
                    mode: 'create' as const,
                    title: 'Create organization',
                    desc: 'Start a new studio or engineering practice workspace',
                    icon: 'add_business',
                  },
                  {
                    mode: 'join' as const,
                    title: 'Join existing organization',
                    desc: 'Enter an invitation code from your studio administrator',
                    icon: 'group_add',
                  },
                  {
                    mode: 'skip' as const,
                    title: 'Skip for now',
                    desc: 'Continue with a personal sandbox workspace',
                    icon: 'arrow_forward',
                  },
                ].map((opt) => {
                  const active = orgMode === opt.mode;
                  return (
                    <button
                      key={opt.mode}
                      type="button"
                      onClick={() => setOrgMode(opt.mode)}
                      className={`text-left p-gutter-md bg-light-surface-container-lowest rounded-xs border flex items-center justify-between cursor-pointer ${
                        active
                          ? 'border-muted-bronze'
                          : 'border-light-outline-variant hover:border-light-primary'
                      }`}
                    >
                      <div className="flex flex-col gap-gutter-xs">
                        <span className="font-body text-title-sm text-light-on-surface">
                          {opt.title}
                        </span>
                        <span className="font-body text-body-sm text-light-outline">{opt.desc}</span>
                      </div>
                      <span
                        className={`material-symbols-outlined text-[18px] ${
                          active ? 'text-bronze-40' : 'text-light-outline'
                        }`}
                      >
                        {opt.icon}
                      </span>
                    </button>
                  );
                })}
              </div>

              {orgMode === 'create' && (
                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md uppercase text-light-on-surface">
                    Organization name
                  </span>
                  <input
                    type="text"
                    value={orgName}
                    onChange={(e) => setOrgName(e.target.value)}
                    placeholder="Vance Architectural Partners"
                    className="w-full px-gutter-md py-gutter-sm bg-light-surface-container-lowest border border-light-outline-variant rounded-xs font-body text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
                  />
                </label>
              )}

              {orgMode === 'join' && (
                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md uppercase text-light-on-surface">
                    Studio invitation code
                  </span>
                  <input
                    type="text"
                    value={inviteCode}
                    onChange={(e) => setInviteCode(e.target.value)}
                    placeholder="BLD-2026-X94"
                    className="w-full px-gutter-md py-gutter-sm bg-light-surface-container-lowest border border-light-outline-variant rounded-xs font-mono text-mono-md text-light-on-surface focus:border-light-primary focus:outline-none"
                  />
                </label>
              )}
            </section>
          )}

          {step === 5 && (
            <section className="flex flex-col gap-gutter-lg">
              <div className="flex flex-col gap-gutter-xs">
                <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-light-on-surface">
                  Invite team members
                </h1>
                <p className="font-body text-body-md text-light-on-surface-variant">
                  Add architects, engineers, or project managers by email. You can also invite
                  collaborators later.
                </p>
              </div>
              <div className="flex gap-gutter-sm">
                <input
                  type="email"
                  value={inviteInput}
                  onChange={(e) => setInviteInput(e.target.value)}
                  placeholder="colleague@engineering-firm.com"
                  className="flex-1 px-gutter-md py-gutter-sm bg-light-surface-container-lowest border border-light-outline-variant rounded-xs font-body text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleAddInvite}
                  className="px-gutter-md py-gutter-sm bg-light-primary text-light-on-primary rounded-sm border border-light-primary hover:bg-navy-20 font-label text-label-md uppercase cursor-pointer"
                >
                  Add Invite
                </button>
              </div>

              {invites.length === 0 ? (
                <div className="p-gutter-lg bg-light-surface-container-lowest border border-light-outline-variant rounded-xs text-center flex flex-col items-center gap-gutter-xs">
                  <span className="material-symbols-outlined text-[24px] text-light-outline">
                    group
                  </span>
                  <p className="font-body text-body-sm text-light-on-surface-variant">
                    No team members invited yet. Add an email above or continue to finish setup.
                  </p>
                </div>
              ) : (
                <ul className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs divide-y divide-light-outline-variant">
                  {invites.map((em) => (
                    <li key={em} className="px-gutter-md py-gutter-sm flex items-center justify-between">
                      <span className="font-body text-body-sm text-light-on-surface">{em}</span>
                      <span className="font-mono text-mono-sm text-bronze-40 uppercase">
                        PENDING
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}

          {step === 6 && (
            <section className="flex flex-col gap-gutter-lg">
              <div className="flex flex-col gap-gutter-xs">
                <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-light-on-surface">
                  Workspace preferences
                </h1>
                <p className="font-body text-body-md text-light-on-surface-variant">
                  Set your default measurement standard and opening canvas view.
                </p>
              </div>
              <div className="flex flex-col gap-gutter-md">
                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md uppercase text-light-on-surface">
                    Measurement units
                  </span>
                  <select
                    value={units}
                    onChange={(e) => setUnits(e.target.value as 'Metric (mm)' | 'Imperial (ft-in)')}
                    className="w-full px-gutter-md py-gutter-sm bg-light-surface-container-lowest border border-light-outline-variant rounded-xs font-body text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
                  >
                    <option value="Metric (mm)">Metric — Millimeters (mm)</option>
                    <option value="Imperial (ft-in)">Imperial — Feet &amp; Inches</option>
                  </select>
                </label>

                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md uppercase text-light-on-surface">
                    Default opening view
                  </span>
                  <select
                    value={defaultView}
                    onChange={(e) =>
                      setDefaultView(
                        e.target.value as
                          | '3D Building Workspace'
                          | '2D Design Studio'
                          | 'Coordination Clash Log'
                      )
                    }
                    className="w-full px-gutter-md py-gutter-sm bg-light-surface-container-lowest border border-light-outline-variant rounded-xs font-body text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
                  >
                    <option value="3D Building Workspace">3D Building Workspace</option>
                    <option value="2D Design Studio">2D Design Studio</option>
                    <option value="Coordination Clash Log">Coordination Clash Log</option>
                  </select>
                </label>
              </div>
            </section>
          )}

          {step === 7 && (
            <section className="flex flex-col gap-gutter-lg">
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md uppercase text-success">SETUP COMPLETE</span>
                <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-light-on-surface">
                  Your workspace is ready
                </h1>
                <p className="font-body text-body-md text-light-on-surface-variant">
                  Review your studio configuration below and enter BUILDOS.
                </p>
              </div>

              <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs divide-y divide-light-outline-variant">
                <div className="p-gutter-md flex items-center justify-between">
                  <span className="font-label text-label-sm uppercase text-light-outline">Name</span>
                  <span className="font-body text-body-md text-light-on-surface">{name}</span>
                </div>
                <div className="p-gutter-md flex items-center justify-between">
                  <span className="font-label text-label-sm uppercase text-light-outline">
                    Discipline
                  </span>
                  <span className="font-body text-body-md text-light-on-surface">
                    {selectedRole}
                  </span>
                </div>
                <div className="p-gutter-md flex items-center justify-between">
                  <span className="font-label text-label-sm uppercase text-light-outline">
                    Organization
                  </span>
                  <span className="font-body text-body-md text-light-on-surface">
                    {resolvedOrgLabel}
                  </span>
                </div>
                <div className="p-gutter-md flex items-center justify-between">
                  <span className="font-label text-label-sm uppercase text-light-outline">
                    Preferences
                  </span>
                  <span className="font-mono text-mono-sm text-light-on-surface">
                    {units} · {defaultView}
                  </span>
                </div>
              </div>
            </section>
          )}

          {error && (
            <p className="font-body text-body-sm text-error" role="alert">
              {error}
            </p>
          )}

          {/* Nav Bar */}
          <div className="pt-gutter-md border-t border-light-outline-variant flex items-center justify-between gap-gutter-md">
            {step > 1 && (
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setStep((s) => s - 1);
                }}
                className="inline-flex items-center justify-center gap-gutter-xs px-gutter-lg py-gutter-sm bg-light-surface-container-lowest text-light-on-surface rounded-sm border border-light-outline-variant hover:border-light-primary cursor-pointer"
              >
                <span className="material-symbols-outlined text-[16px]">arrow_back</span>
                <span className="font-label text-label-lg uppercase">Back</span>
              </button>
            )}
            <div className="ml-auto">
              <button
                type="button"
                onClick={handleContinue}
                className="inline-flex items-center justify-center gap-gutter-xs px-gutter-xl py-gutter-sm bg-light-primary text-light-on-primary rounded-sm border border-light-primary hover:bg-navy-20 cursor-pointer"
              >
                <span className="font-label text-label-lg uppercase">
                  {step === 7 ? 'Enter Workspace' : step === 1 ? 'Begin Setup' : 'Continue'}
                </span>
                <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
              </button>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};
