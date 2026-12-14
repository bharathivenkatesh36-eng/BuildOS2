import React, { useState } from 'react';
import { useBuildOS } from '../../context/BuildOSContext';
import { IMAGES } from '../../data/mockData';
import { ImageWithFallback } from '../../components/ImageWithFallback';
import { PublicFooter, PublicHeader } from '../../components/PublicChrome';

export const ContactDemo: React.FC = () => {
  const { navigate } = useBuildOS();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [company, setCompany] = useState('');
  const [projectType, setProjectType] = useState('Architecture Studio');
  const [message, setMessage] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !email.trim() || !email.includes('@')) {
      setError('Please enter your full name and a valid studio email address.');
      return;
    }
    setError(null);
    setSubmitted(true);
  };

  return (
    <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface">
      <PublicHeader activeNav="contact" />

      <main className="flex-1 pt-20">
        {/* Compact Pavilion Hero */}
        <section className="relative bg-light-primary text-white py-section border-b border-navy-20 overflow-hidden">
          <ImageWithFallback
            src={IMAGES.portfolio_pavilion}
            alt="Architectural travertine courtyard pavilion"
            className="absolute inset-0 w-full h-full object-cover opacity-30"
            fallbackLabel="BUILDOS STUDIO CONTACT"
          />
          <div className="relative z-10 max-w-[1360px] mx-auto px-gutter-lg lg:px-page-margin">
            <span className="font-label text-label-md uppercase text-bronze-80">
              STUDIO INQUIRIES &amp; PRIVATE DEMO
            </span>
            <h1 className="font-display text-display-md-mobile lg:text-display-md text-white mt-gutter-xs max-w-2xl">
              Begin a Conversation With Our Architectural Team.
            </h1>
          </div>
        </section>

        {/* Split Form + Cards */}
        <section className="py-section bg-light-surface">
          <div className="max-w-[1360px] mx-auto px-gutter-lg lg:px-page-margin grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-start">
            {/* Left: Form */}
            <div className="lg:col-span-7 bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-xl">
              {submitted ? (
                <div className="flex flex-col gap-gutter-md py-gutter-lg">
                  <div className="w-10 h-10 bg-success/15 border border-success text-success rounded-xs flex items-center justify-center">
                    <span className="material-symbols-outlined text-[22px]">check_circle</span>
                  </div>
                  <h2 className="font-headline text-headline-md text-light-on-surface">
                    Demo Request Received
                  </h2>
                  <p className="font-body text-body-md text-light-on-surface-variant">
                    Thank you, <strong>{fullName}</strong>. An architectural systems specialist will
                    reach out to <span className="font-mono">{email}</span> within one business day
                    to schedule your live workspace walkthrough.
                  </p>
                  <div className="flex flex-wrap gap-gutter-md pt-gutter-sm">
                    <button
                      type="button"
                      onClick={() => {
                        setSubmitted(false);
                        setFullName('');
                        setEmail('');
                        setCompany('');
                        setMessage('');
                      }}
                      className="px-gutter-lg py-gutter-sm border border-light-outline-variant rounded-sm font-label text-label-md uppercase text-light-on-surface hover:border-light-primary cursor-pointer"
                    >
                      Send Another Enquiry
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate('dashboard')}
                      className="px-gutter-lg py-gutter-sm bg-light-primary text-white rounded-sm font-label text-label-md uppercase hover:bg-navy-20 cursor-pointer"
                    >
                      Explore Live Dashboard
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md" noValidate>
                  <div className="border-b border-light-outline-variant pb-gutter-md">
                    <h2 className="font-headline text-headline-md text-light-on-surface">
                      Request a Private Platform Demo
                    </h2>
                    <p className="font-body text-body-sm text-light-outline mt-gutter-xs">
                      Tailored walkthroughs for architectural practices, structural firms, and
                      luxury residential builders.
                    </p>
                  </div>

                  {error && (
                    <div className="p-gutter-sm bg-error/10 border border-error rounded-xs font-body text-body-sm text-error">
                      {error}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
                    <label className="flex flex-col gap-gutter-xs">
                      <span className="font-label text-label-md uppercase text-light-on-surface">
                        Full Name
                      </span>
                      <input
                        type="text"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="Marcus Vance"
                        className="px-gutter-md py-gutter-sm bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-md focus:border-light-primary focus:outline-none"
                      />
                    </label>
                    <label className="flex flex-col gap-gutter-xs">
                      <span className="font-label text-label-md uppercase text-light-on-surface">
                        Studio Email
                      </span>
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="name@studio.arch"
                        className="px-gutter-md py-gutter-sm bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-md focus:border-light-primary focus:outline-none"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
                    <label className="flex flex-col gap-gutter-xs">
                      <span className="font-label text-label-md uppercase text-light-on-surface">
                        Organization / Practice
                      </span>
                      <input
                        type="text"
                        value={company}
                        onChange={(e) => setCompany(e.target.value)}
                        placeholder="Vance Architectural Partners"
                        className="px-gutter-md py-gutter-sm bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-md focus:border-light-primary focus:outline-none"
                      />
                    </label>
                    <label className="flex flex-col gap-gutter-xs">
                      <span className="font-label text-label-md uppercase text-light-on-surface">
                        Practice Discipline
                      </span>
                      <select
                        value={projectType}
                        onChange={(e) => setProjectType(e.target.value)}
                        className="px-gutter-md py-gutter-sm bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-md focus:border-light-primary focus:outline-none"
                      >
                        <option>Architecture Studio</option>
                        <option>Structural &amp; Civil Engineering</option>
                        <option>MEP &amp; Building Services</option>
                        <option>Luxury Custom Builder</option>
                        <option>Enterprise Portfolio Owner</option>
                      </select>
                    </label>
                  </div>

                  <label className="flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-md uppercase text-light-on-surface">
                      Project Scope &amp; Objectives
                    </span>
                    <textarea
                      rows={4}
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder="Tell us about your upcoming residential or commercial projects and team size..."
                      className="px-gutter-md py-gutter-sm bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-md focus:border-light-primary focus:outline-none"
                    />
                  </label>

                  <button
                    type="submit"
                    className="inline-flex items-center justify-center px-gutter-xl py-gutter-sm bg-light-primary text-white rounded-sm hover:bg-navy-20 font-label text-label-lg uppercase cursor-pointer"
                  >
                    Submit Demo Request
                  </button>
                </form>
              )}
            </div>

            {/* Right: 4 Enquiry Cards & Studio Details */}
            <div className="lg:col-span-5 flex flex-col gap-gutter-md">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
                {[
                  {
                    tag: 'ARCHITECTURE',
                    title: 'Studio Onboarding',
                    desc: 'Migrate active DWG/IFC projects with custom library templates.',
                  },
                  {
                    tag: 'ENGINEERING',
                    title: 'BIM Coordination',
                    desc: 'Review automated clash detection & penetration approval workflows.',
                  },
                  {
                    tag: 'ENTERPRISE',
                    title: 'Multi-Office Deployment',
                    desc: 'Role permissions, revision locks, and security compliance.',
                  },
                  {
                    tag: 'CLIENTS',
                    title: 'Owner Walkthroughs',
                    desc: 'Turnkey presentation portals for residential commissions.',
                  },
                ].map((c) => (
                  <div
                    key={c.title}
                    className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-xs"
                  >
                    <span className="font-mono text-mono-sm text-bronze-40">{c.tag}</span>
                    <h3 className="font-headline text-title-lg text-light-on-surface">{c.title}</h3>
                    <p className="font-body text-body-sm text-light-on-surface-variant">{c.desc}</p>
                  </div>
                ))}
              </div>

              <div className="bg-light-primary text-white border border-navy-20 rounded-xs p-gutter-lg flex flex-col gap-gutter-sm">
                <span className="font-label text-label-sm uppercase text-bronze-80">
                  DIRECT STUDIO OFFICES
                </span>
                <div className="flex flex-col gap-1">
                  <span className="font-headline text-title-lg">Scottsdale · Zurich</span>
                  <span className="font-mono text-mono-sm text-warm-ivory/85">
                    studio@buildos.arch · +1 (480) 555-0194
                  </span>
                  <span className="font-body text-body-sm text-warm-ivory/75">
                    7120 E Camelback Rd, Suite 400 · Limmatquai 92, 8001 Zürich
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
};
