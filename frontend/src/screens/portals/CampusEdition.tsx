import React, { FormEvent, useState } from 'react';
import { AppShell } from '../../components/AppShell';
import { ImageWithFallback } from '../../components/ImageWithFallback';
import { useBuildOS } from '../../context/BuildOSContext';
import { PART2_IMAGES } from '../../data/part2Data';

interface GalleryProject {
  id: string;
  tag: string;
  title: string;
  authors: string;
  img: string;
  submitted: boolean;
}

interface AssignmentRow {
  team: string;
  submission: string;
  progress: string;
  review: string;
  tone: 'success' | 'bronze';
}

const INITIAL_GALLERY: GalleryProject[] = [
  {
    id: 'G1',
    tag: 'ARC 401 · TEAM ALPHA',
    title: 'Courtyard Solar Pavilion',
    authors: 'Maya Patel, Liam O’Connor · REV 03.1',
    img: PART2_IMAGES.bim3dCutaway,
    submitted: false,
  },
  {
    id: 'G2',
    tag: 'CVE 312 · TEAM BETA',
    title: 'Hybrid Steel-Timber Span',
    authors: 'Noah Alvarez, Hannah Chen · REV 02.4',
    img: PART2_IMAGES.portfolioPavilion,
    submitted: false,
  },
  {
    id: 'G3',
    tag: 'ARC 204 · TEAM GAMMA',
    title: 'Two-Storey Studio Residence',
    authors: 'Aiden Brooks, Sofia Rossi · REV 01.8',
    img: PART2_IMAGES.hero3dModel,
    submitted: false,
  },
];

const INITIAL_ASSIGNMENTS: AssignmentRow[] = [
  {
    team: 'Team Alpha',
    submission: 'REV 03.1 · Solar Study',
    progress: '90%',
    review: 'Reviewed',
    tone: 'success',
  },
  {
    team: 'Team Beta',
    submission: 'REV 02.4 · Clash Check',
    progress: '75%',
    review: 'Pending Critique',
    tone: 'bronze',
  },
  {
    team: 'Team Gamma',
    submission: 'REV 01.8 · Floor Plan',
    progress: '60%',
    review: 'In Progress',
    tone: 'bronze',
  },
];

export const CampusEdition: React.FC = () => {
  const { navigate } = useBuildOS();

  const [roleView, setRoleView] = useState<'student' | 'faculty'>('student');
  const [activeStrip, setActiveStrip] = useState('sec-dashboard');
  const [gallery, setGallery] = useState<GalleryProject[]>(INITIAL_GALLERY);
  const [assignments, setAssignments] = useState<AssignmentRow[]>(INITIAL_ASSIGNMENTS);
  const [showNewProject, setShowNewProject] = useState(false);
  const [newProjTitle, setNewProjTitle] = useState('');
  const [newProjCourse, setNewProjCourse] = useState('ARC 401 · TEAM DELTA');
  const [showNewAssignment, setShowNewAssignment] = useState(false);
  const [newAssignTeam, setNewAssignTeam] = useState('');
  const [newAssignSub, setNewAssignSub] = useState('');
  const [feed, setFeed] = useState([
    {
      author: 'Prof. Elena Vance, AIA · Faculty Critique',
      text: 'Team Alpha: Deepen the south roof overhang by 450 mm to shade the afternoon clerestory.',
      highlight: false,
    },
    {
      author: 'Maya Patel · Team Alpha',
      text: 'Updated REV 03.1 overhang and shared 3D model link with Liam for structural check.',
      highlight: false,
    },
  ]);
  const [feedInput, setFeedInput] = useState('');

  function jumpTo(id: string) {
    setActiveStrip(id);
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function handleSubmitRevision(id: string) {
    setGallery((prev) => prev.map((g) => (g.id === id ? { ...g, submitted: true } : g)));
  }

  function handleCreateProject(e: FormEvent) {
    e.preventDefault();
    const title = newProjTitle.trim();
    if (!title) return;
    setGallery((prev) => [
      {
        id: `G-${Date.now()}`,
        tag: newProjCourse,
        title,
        authors: roleView === 'faculty' ? 'Faculty Template · REV 01.0' : 'Studio Cohort · REV 01.0',
        img: PART2_IMAGES.hero3dModel,
        submitted: false,
      },
      ...prev,
    ]);
    setNewProjTitle('');
    setShowNewProject(false);
  }

  function handleCreateAssignment(e: FormEvent) {
    e.preventDefault();
    if (!newAssignTeam.trim() || !newAssignSub.trim()) return;
    setAssignments((prev) => [
      ...prev,
      {
        team: newAssignTeam.trim(),
        submission: newAssignSub.trim(),
        progress: '25%',
        review: 'Assigned',
        tone: 'bronze',
      },
    ]);
    setNewAssignTeam('');
    setNewAssignSub('');
    setShowNewAssignment(false);
  }

  function handlePostNote(e: FormEvent) {
    e.preventDefault();
    const val = feedInput.trim();
    if (!val) return;
    setFeed((prev) => [
      ...prev,
      {
        author: roleView === 'faculty' ? 'Faculty Reviewer · Just now' : 'Campus Member · Just now',
        text: val,
        highlight: true,
      },
    ]);
    setFeedInput('');
  }

  return (
    <AppShell fullBleed>
      <div className="flex-1 flex flex-col bg-light-surface text-light-on-surface">
        {/* Sub-header banner with Future Expansion indicator */}
        <div className="bg-light-primary text-light-on-primary border-b border-navy-20 px-gutter-md py-gutter-sm flex flex-wrap items-center justify-between gap-gutter-md">
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <span className="px-2 py-0.5 rounded-xs bg-muted-bronze text-deep-navy font-mono text-[10px] font-semibold uppercase tracking-wider">
              FUTURE EXPANSION MODULE · ACADEMIC PREVIEW
            </span>
            <span className="font-body text-title-sm text-white">Campus Edition</span>
            <span className="hidden md:inline font-mono text-mono-sm text-bronze-80">
              SCHOOL OF ARCHITECTURE &amp; CIVIL ENG · FALL 2026
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-gutter-sm">
            <div className="inline-flex border border-navy-20 rounded-xs overflow-hidden">
              <button
                type="button"
                onClick={() => setRoleView('student')}
                className={`px-gutter-sm py-gutter-xs font-label text-label-sm uppercase whitespace-nowrap cursor-pointer ${
                  roleView === 'student'
                    ? 'bg-light-secondary text-light-on-secondary'
                    : 'bg-navy-20 text-warm-ivory'
                }`}
              >
                Student View
              </button>
              <button
                type="button"
                onClick={() => setRoleView('faculty')}
                className={`px-gutter-sm py-gutter-xs font-label text-label-sm uppercase whitespace-nowrap cursor-pointer ${
                  roleView === 'faculty'
                    ? 'bg-light-secondary text-light-on-secondary'
                    : 'bg-navy-20 text-warm-ivory'
                }`}
              >
                Faculty View
              </button>
            </div>
            <button
              type="button"
              onClick={() => setShowNewProject((v) => !v)}
              className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs bg-navy-20 border border-muted-bronze text-warm-ivory hover:text-white rounded-xs font-label text-label-sm uppercase whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                add
              </span>
              <span>Create Design Project</span>
            </button>
          </div>
        </div>

        <nav
          aria-label="Campus Sections"
          className="bg-light-surface-container-lowest border-b border-light-outline-variant px-gutter-md py-gutter-xs flex flex-wrap items-center gap-gutter-md font-body text-body-sm"
        >
          {[
            { id: 'sec-dashboard', label: 'Campus Dashboard' },
            { id: 'sec-courses', label: 'Courses & Exercises' },
            { id: 'sec-gallery', label: 'Student Projects & Gallery' },
            { id: 'sec-faculty', label: 'Faculty Workspace' },
            { id: 'sec-reviews', label: 'Submissions & Reviews' },
            { id: 'sec-collab', label: 'Student Collaboration' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => jumpTo(item.id)}
              className={`pb-1 cursor-pointer whitespace-nowrap ${
                activeStrip === item.id
                  ? 'text-light-primary border-b-2 border-light-secondary'
                  : 'text-light-outline hover:text-light-on-surface'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <div className="flex-1 p-gutter-md md:p-gutter-lg max-w-[1440px] w-full mx-auto flex flex-col gap-gutter-lg">
          {showNewProject && (
            <form
              onSubmit={handleCreateProject}
              className="p-gutter-md bg-ivory-95 border border-light-secondary rounded-xs flex flex-wrap items-end gap-gutter-sm"
            >
              <div className="flex-1 min-w-[200px]">
                <label className="font-label text-label-sm uppercase text-light-outline block mb-1">
                  New Studio Project Title
                </label>
                <input
                  type="text"
                  value={newProjTitle}
                  onChange={(e) => setNewProjTitle(e.target.value)}
                  placeholder="e.g. Arroyo Timber Visitor Center"
                  className="w-full px-gutter-sm py-gutter-xs bg-white border border-light-outline-variant rounded-xs font-body text-body-sm"
                />
              </div>
              <div>
                <label className="font-label text-label-sm uppercase text-light-outline block mb-1">
                  Course &amp; Team
                </label>
                <input
                  type="text"
                  value={newProjCourse}
                  onChange={(e) => setNewProjCourse(e.target.value)}
                  className="px-gutter-sm py-gutter-xs bg-white border border-light-outline-variant rounded-xs font-mono text-mono-sm"
                />
              </div>
              <button
                type="submit"
                className="px-gutter-md py-gutter-xs bg-light-primary text-light-on-primary rounded-xs font-label text-label-sm uppercase cursor-pointer"
              >
                Launch Project
              </button>
            </form>
          )}

          <section id="sec-dashboard" className="flex flex-col gap-gutter-sm">
            <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
              <div>
                <span className="font-label text-label-sm uppercase text-bronze-40 block">
                  INSTITUTIONAL WORKSPACE ·{' '}
                  {roleView === 'faculty' ? 'FACULTY REVIEW MODE' : 'STUDENT STUDIO MODE'}
                </span>
                <h1 className="font-headline text-headline-md text-light-on-surface">
                  Studio Learning &amp; BIM Coordination Hub
                </h1>
              </div>
              <span className="px-gutter-sm py-gutter-xs bg-ivory-95 border border-muted-bronze rounded-xs font-mono text-mono-sm text-bronze-40 tabular-nums">
                ACADEMIC LAB SEATS: 180 / 250
              </span>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-gutter-md">
              <div className="p-gutter-md bg-light-surface-container-lowest border border-light-outline-variant rounded-xs">
                <span className="font-label text-label-sm uppercase text-light-outline block">
                  Active Courses
                </span>
                <span className="font-mono text-headline-sm text-light-on-surface tabular-nums">
                  6
                </span>
                <span className="font-body text-body-sm text-light-outline block">
                  Architecture &amp; Civil
                </span>
              </div>
              <div className="p-gutter-md bg-light-surface-container-lowest border border-light-outline-variant rounded-xs">
                <span className="font-label text-label-sm uppercase text-light-outline block">
                  Team Assignments
                </span>
                <span className="font-mono text-headline-sm text-light-on-surface tabular-nums">
                  18 Teams
                </span>
                <span className="font-body text-body-sm text-bronze-40 block">
                  72 Enrolled Students
                </span>
              </div>
              <div className="p-gutter-md bg-light-surface-container-lowest border border-light-outline-variant rounded-xs">
                <span className="font-label text-label-sm uppercase text-light-outline block">
                  Project Submissions
                </span>
                <span className="font-mono text-headline-sm text-light-on-surface tabular-nums">
                  {12 + gallery.filter((g) => g.submitted).length}
                </span>
                <span className="font-body text-body-sm text-success block">
                  Ready for Critique
                </span>
              </div>
              <div className="p-gutter-md bg-light-surface-container-lowest border border-light-outline-variant rounded-xs">
                <span className="font-label text-label-sm uppercase text-light-outline block">
                  Design Reviews
                </span>
                <span className="font-mono text-headline-sm text-light-on-surface tabular-nums">
                  9
                </span>
                <span className="font-body text-body-sm text-light-outline block">
                  Faculty Feedback Posted
                </span>
              </div>
            </div>
          </section>

          <section id="sec-courses" className="flex flex-col gap-gutter-sm">
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-headline-sm text-light-on-surface">
                Courses &amp; Building Design Exercises
              </h2>
              <span className="font-mono text-mono-sm text-light-outline">FALL SEMESTER</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md">
              <article className="p-gutter-md bg-light-surface-container-lowest border border-light-outline-variant rounded-xs flex flex-col justify-between gap-gutter-sm">
                <div>
                  <span className="font-mono text-mono-sm text-bronze-40 block">
                    ARC 401 · STUDIO IV
                  </span>
                  <h3 className="font-headline text-title-lg text-light-on-surface">
                    Desert Pavilion Studio
                  </h3>
                  <p className="font-body text-body-sm text-light-on-surface-variant text-pretty">
                    Exercise: Passive solar courtyard residence with 3D daylighting review.
                  </p>
                </div>
                <div className="pt-gutter-xs border-t border-light-outline-variant flex justify-between font-mono text-mono-sm text-light-outline tabular-nums">
                  <span>6 TEAMS · 24 STUDENTS</span>
                  <span>DUE DEC 18</span>
                </div>
              </article>

              <article className="p-gutter-md bg-light-surface-container-lowest border border-light-outline-variant rounded-xs flex flex-col justify-between gap-gutter-sm">
                <div>
                  <span className="font-mono text-mono-sm text-bronze-40 block">
                    CVE 312 · STRUCTURAL BIM
                  </span>
                  <h3 className="font-headline text-title-lg text-light-on-surface">
                    Steel &amp; MEP Coordination
                  </h3>
                  <p className="font-body text-body-sm text-light-on-surface-variant text-pretty">
                    Exercise: Resolve beam-duct geometry clashes across two-storey frame.
                  </p>
                </div>
                <div className="pt-gutter-xs border-t border-light-outline-variant flex justify-between font-mono text-mono-sm text-light-outline tabular-nums">
                  <span>8 TEAMS · 32 STUDENTS</span>
                  <span>DUE DEC 20</span>
                </div>
              </article>

              <article className="p-gutter-md bg-light-surface-container-lowest border border-light-outline-variant rounded-xs flex flex-col justify-between gap-gutter-sm">
                <div>
                  <span className="font-mono text-mono-sm text-bronze-40 block">
                    ARC 204 · BIM LAB
                  </span>
                  <h3 className="font-headline text-title-lg text-light-on-surface">
                    Fundamentals of 3D Modeling
                  </h3>
                  <p className="font-body text-body-sm text-light-on-surface-variant text-pretty">
                    Exercise: Convert 2D floor plans into parametric walls, doors, and slabs.
                  </p>
                </div>
                <div className="pt-gutter-xs border-t border-light-outline-variant flex justify-between font-mono text-mono-sm text-light-outline tabular-nums">
                  <span>4 TEAMS · 16 STUDENTS</span>
                  <span>DUE DEC 22</span>
                </div>
              </article>
            </div>
          </section>

          <section id="sec-gallery" className="flex flex-col gap-gutter-sm">
            <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
              <h2 className="font-headline text-headline-sm text-light-on-surface">
                Student Projects &amp; Educational Gallery
              </h2>
              <span className="font-mono text-mono-sm text-bronze-40">3D MODEL PRESENTATIONS</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md">
              {gallery.map((item) => (
                <article
                  key={item.id}
                  className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs overflow-hidden flex flex-col justify-between"
                >
                  <div>
                    <ImageWithFallback
                      src={item.img}
                      alt={item.title}
                      className="w-full h-44 object-cover block border-b border-light-outline-variant"
                    />
                    <div className="p-gutter-md flex flex-col gap-gutter-xs">
                      <span className="font-mono text-mono-sm text-bronze-40">{item.tag}</span>
                      <h3 className="font-headline text-title-md text-light-on-surface">
                        {item.title}
                      </h3>
                      <p className="font-body text-body-sm text-light-outline">{item.authors}</p>
                    </div>
                  </div>
                  <div className="px-gutter-md py-gutter-sm bg-light-surface-container-low border-t border-light-outline-variant flex items-center justify-between gap-gutter-xs">
                    <button
                      type="button"
                      onClick={() => navigate('workspace-3d')}
                      className="px-gutter-sm py-gutter-xs bg-light-primary text-light-on-primary rounded-xs font-label text-label-sm uppercase whitespace-nowrap cursor-pointer"
                    >
                      Present 3D Model
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSubmitRevision(item.id)}
                      className={`px-gutter-sm py-gutter-xs border rounded-xs font-label text-label-sm uppercase whitespace-nowrap cursor-pointer ${
                        item.submitted
                          ? 'bg-success text-on-success border-success'
                          : 'border-light-outline-variant hover:border-light-secondary'
                      }`}
                    >
                      {item.submitted ? 'Submitted' : 'Submit Revision'}
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </section>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-gutter-md">
            <section
              id="sec-faculty"
              className="xl:col-span-7 bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-md"
            >
              <div className="flex flex-wrap items-center justify-between gap-gutter-sm border-b border-light-outline-variant pb-gutter-xs">
                <div>
                  <span className="font-label text-label-sm uppercase text-bronze-40 block">
                    FACULTY WORKSPACE
                  </span>
                  <h2 className="font-headline text-title-lg text-light-on-surface">
                    Team Assignments &amp; Submission Review
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setShowNewAssignment((v) => !v)}
                  className="px-gutter-sm py-gutter-xs bg-light-secondary text-light-on-secondary rounded-xs font-label text-label-sm uppercase cursor-pointer"
                >
                  Create Assignment
                </button>
              </div>

              {showNewAssignment && (
                <form
                  onSubmit={handleCreateAssignment}
                  className="p-gutter-sm bg-ivory-95 border border-light-secondary rounded-xs flex flex-wrap gap-gutter-xs"
                >
                  <input
                    type="text"
                    value={newAssignTeam}
                    onChange={(e) => setNewAssignTeam(e.target.value)}
                    placeholder="Team name (e.g. Team Delta)"
                    className="px-gutter-sm py-gutter-xs bg-white border border-light-outline-variant rounded-xs font-body text-body-sm flex-1 min-w-[140px]"
                  />
                  <input
                    type="text"
                    value={newAssignSub}
                    onChange={(e) => setNewAssignSub(e.target.value)}
                    placeholder="Milestone (e.g. REV 01.0 · Massing)"
                    className="px-gutter-sm py-gutter-xs bg-white border border-light-outline-variant rounded-xs font-body text-body-sm flex-1 min-w-[180px]"
                  />
                  <button
                    type="submit"
                    className="px-gutter-sm py-gutter-xs bg-light-primary text-light-on-primary rounded-xs font-label text-label-sm uppercase cursor-pointer"
                  >
                    Assign
                  </button>
                </form>
              )}

              <div id="sec-reviews" className="w-full overflow-x-auto">
                <table className="w-full min-w-[540px] text-left border-collapse font-body text-body-sm">
                  <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                    <tr>
                      <th scope="col" className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase">
                        Team
                      </th>
                      <th scope="col" className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase">
                        Submission
                      </th>
                      <th scope="col" className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase">
                        Progress
                      </th>
                      <th scope="col" className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase">
                        Review
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-light-outline-variant">
                    {assignments.map((row, idx) => (
                      <tr key={idx}>
                        <td className="px-gutter-sm py-gutter-xs">{row.team}</td>
                        <td className="px-gutter-sm py-gutter-xs font-mono text-mono-sm">
                          {row.submission}
                        </td>
                        <td className="px-gutter-sm py-gutter-xs font-mono text-mono-sm tabular-nums">
                          {row.progress}
                        </td>
                        <td className="px-gutter-sm py-gutter-xs">
                          <span
                            className={`px-gutter-xs rounded-xs font-label text-label-sm uppercase ${
                              row.tone === 'success'
                                ? 'bg-success text-on-success'
                                : 'bg-ivory-95 border border-muted-bronze text-bronze-40'
                            }`}
                          >
                            {row.review}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section
              id="sec-collab"
              className="xl:col-span-5 bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col justify-between gap-gutter-sm"
            >
              <div className="flex flex-col gap-gutter-sm">
                <div className="flex items-center justify-between border-b border-light-outline-variant pb-gutter-xs">
                  <h2 className="font-headline text-title-lg text-light-on-surface">
                    Critique Feedback &amp; Collaboration
                  </h2>
                  <span className="font-mono text-mono-sm text-bronze-40">LIVE THREAD</span>
                </div>

                <div className="flex flex-col gap-gutter-xs">
                  {feed.map((item, idx) => (
                    <div
                      key={idx}
                      className={`p-gutter-sm border rounded-xs ${
                        item.highlight
                          ? 'bg-ivory-95 border-light-secondary'
                          : 'bg-light-surface-container-low border-light-outline-variant'
                      }`}
                    >
                      <span className="font-mono text-mono-sm text-bronze-40 block">
                        {item.author}
                      </span>
                      <p className="font-body text-body-sm text-light-on-surface text-pretty">
                        {item.text}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <form
                onSubmit={handlePostNote}
                className="flex gap-gutter-xs pt-gutter-xs border-t border-light-outline-variant"
              >
                <input
                  type="text"
                  value={feedInput}
                  onChange={(e) => setFeedInput(e.target.value)}
                  placeholder="Add faculty feedback or teammate note..."
                  aria-label="Add faculty feedback or teammate note"
                  className="flex-1 px-gutter-sm py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-sm focus:outline-none focus:border-light-primary"
                />
                <button
                  type="submit"
                  className="px-gutter-md py-gutter-xs bg-light-primary text-light-on-primary rounded-xs font-label text-label-sm uppercase cursor-pointer"
                >
                  Post
                </button>
              </form>
            </section>
          </div>
        </div>
      </div>
    </AppShell>
  );
};
