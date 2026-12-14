import { useState, useEffect, useCallback, useRef, useMemo, type FormEvent } from "react";
// ============================================================================
// BUILDOS UNIFIED PART 2 — SINGLE-FILE INTEGRATION BUNDLE
// Drop this file into your React + TypeScript + Tailwind v4 project.
// Default export: <BuildOSPart2App initialScreen="clash-studio" />
// Required Google Fonts, Tailwind @theme tokens, and Express /api/assistant
// server route are included at the bottom of this file.
// ============================================================================

// --- 1. TYPES ---
export type ScreenId =
  | 'engineering'
  | 'clash-studio'
  | 'clash-center'
  | 'ai-assistant'
  | 'collaboration'
  | 'version-control'
  | 'cost-estimation'
  | 'project-reports'
  | 'marketplace'
  | 'customer-portal'
  | 'campus'
  | 'enterprise-admin'
  | 'org-settings';

export interface ScreenMeta {
  id: ScreenId;
  label: string;
  group: 'Core Workspaces' | 'Coordination & AI' | 'Cost & Reporting' | 'Portals & Admin';
  icon: string;
  subtitle: string;
}

export type DisciplineName =
  | 'Architecture'
  | 'Structural'
  | 'Electrical'
  | 'Plumbing'
  | 'HVAC'
  | 'Interior Design';

export interface DisciplineItem {
  id: string;
  cat: string;
  name: string;
  specs: [string, string][];
}

export interface DisciplineTask {
  title: string;
  meta: string;
  status: string;
}

export interface DisciplineComment {
  author: string;
  role: string;
  text: string;
}

export interface DisciplineData {
  owner: string;
  perm: string;
  review: string;
  badge: string;
  focusLabel: string;
  box: [number, number, number, number];
  items: DisciplineItem[];
  tasks: DisciplineTask[];
  comments: DisciplineComment[];
}

export interface StudioClashItem {
  id: string;
  title: string;
  desc: string;
  d1: string;
  d2: string;
  loc: string;
  shortLoc: string;
  comp: string;
  sev: 'Critical' | 'Major' | 'Minor';
  status: 'Open' | 'In Review' | 'Resolved';
  assignee: string;
  notes: string;
}

export interface CenterClashItem {
  id: string;
  title: string;
  pair: string;
  type: 'Hard Clash' | 'Clearance Issue';
  loc: string;
  sev: 'Critical' | 'Major' | 'Minor';
  status: 'Open' | 'Reviewed' | 'Resolved';
  assignee: string;
  comps: string[];
  desc: string;
  pinTop: string;
  pinLeft: string;
}

export interface AssistantMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  refs?: string[];
  uncertaintyNote?: string;
  isError?: boolean;
}

export interface MarketplaceProduct {
  id: string;
  cat: string;
  name: string;
  mfr: string;
  dim: string;
  mat: string;
  spec: string;
  info: string;
  img: string;
  saved: boolean;
  addedToProject?: boolean;
}

// --- 2. DATA & HOTLINKED ASSETS ---
export const IMAGES = {
  bim3dCutaway:
    'https://lh3.googleusercontent.com/aida/ALJJyrCGtTqytLaKX5xPeGkkrBENpaVu4Ks_OzMRE5il_y8vaYh6hqk6DuCpYkqNIePYofC4RBis9WrKlu3JMYlqa86tIto8pxvtqG-KjnaPYKbeWvhuz3HHUdYtUYaxuEMBFZLkvcT_z9Qwa_j3HedWZBDDiUbGfjtJetmteMjaTUUDnb09-efbQ3cb6o9O1X3jxMSad4rncdck_9nizP3S5N-4o9q_PcqEplkqx-T1Ag8Il05Mvvw',
  heroResidenceTwilight:
    'https://lh3.googleusercontent.com/aida/ALJJyrDsu7Mrk8EQLgiTkyGQonreQi0Hd5XK1apX_lvbYeTZM5n6rpkT7YAXoAKvVRfZA86IodmCt0fDSRCFsdSW2TTJj9XxD-vxGttJ-qKdColylmH96jCKh_wI6FqqqAnVITgS-fYwaaLOo3hLEC1G3b5B25s_6g_o9yvz5OglC3kJxB6d85Wt3K4LABjDqXMR9HYj5KDGMJ_RWc_ayi44deUJFYeLafmo6jnjuw2qBTyFD2CMl9v76uL23UgLvwYt',
  clashMepBeam:
    'https://lh3.googleusercontent.com/aida/ALJJyrAnoVa2DYRpORV9uR2XCM-vycWb4_GhiuFAltqpwSu7TLaURnJKThyL_JbvnvqJ2HCuJmD2EBJiBGIZdyreFA5toBrqEXjkp2o98EQiBWVLtJkNOv6NblHjJ9DSyTsGJpSmdBstqqhBIaiq5uMAY9siUu9iT3oA1zvouNj4sB-8VxdB5b2lf8daFIAYY33FPPDfBNRnNTY_Nf63gC9t9ZXRf95degv0cRWcqXShq_qDcrdr4L3E',
  clashMultistoreyBim:
    'https://lh3.googleusercontent.com/aida/ALJJyrDKiNS_N2si3pBLfRwMf5KiBbVvQkjzus5_l_Y7V4sfwgI-dsOv02-Upl1XgKntLznLKpJwRlJ_m3-n7TRtzwkTHJyRRcfduJtCfMVahtMoWgwhYXC80L2QNmqU-DtV-KUzzE_4HfN0ULMWd83F-iNUDe255cyJWltFfp1Hon3vnWnyLP4FxdhFfMvnXWBv_d0thNiMBam3E797LUaaZZNYyZY209f9xVFItgGy9hxAALjnfWVp5VJ5HLsbog',
  mktWindowMullion:
    'https://lh3.googleusercontent.com/aida/ALJJyrBcfH3ZqCJPsaMkPSfTutEfTUlY7BHagSmCDAJRHCB-Vk64S5Q7v88vhKLtMqfg4217pAriQNjF7-VUL_OonqiJcExZ1GzTOnXTuOByAqpGDY0Q0IqEzVrsfl2yjV6ycSXEGcPppO2n5yjJ9TN38Wn6aVtNKUVQ0zr87Y_3YPqnyUjIM3JsTfZOuYJPxzrWbszxwJtMZkmhlWBfqP83sw8RPsnNuEBv_16D7hwVKQEXhHxp6Wb7SpR5rPI',
  mktTravertineSlab:
    'https://lh3.googleusercontent.com/aida/ALJJyrBfEN_V821Wwh0yuBiubO-10GAEy9zh2C5QNPIjC7PlR3liq8lNGvtAnZpA33qwarozaXXs7DiAd7zyKNCWzx2HfW0Sp3wJDAmR5vBf6LcpoKAkrabBjPEwQdVyndpSAnPSzWV__rlvHCe47CU9MIHaAVggLpS7EzN34EXcnsGBuTO3UWrFJ8TaGFrB7c0z9Fri4oYIuANoCMBSUQ9FmMPgWu7PI2aWv0jU0mEu0gvsPVEUGHe_xpAdgkNl',
  mktPendantBrass:
    'https://lh3.googleusercontent.com/aida/ALJJyrAQ-GPe0r9BoIZC7MyZrNwBBT0bxBi2GFxLxtA24OkuwJsSTrqwQL8n4-fJKe-YLqpwlpzolC6ipDSkH9G1xInCaupxFj4KQOfeZy2hWE_x_LNkwoGy5ax_CjKClkFLAb-IJctpqxFBmel701Gaj3iH54X5bYjGFT_1WBbA_-FwfW80hScN2uzY0_Wy-htkgzpTli5SyfkqJHPAHn0WtNtKgkYJymcTDMXOOONcIJec8b6xlp2TzDziqA',
  mktKitchenIsland:
    'https://lh3.googleusercontent.com/aida/ALJJyrBLf58ALtAfrbIa5_iCmKJxIUZMZTho9dJpvw_JjoO1EPeqFR6nTBLEtYT2rKATykOgXP4Eo8pqJPl2-tB7WOrB3PVSZH_LYuR9xm2DGcCvzEVJJ1seulMSX3XD1sYw8LXF02Qu1alKtpYvwmzlogHNYYZL7GuxXw4rhTm2UFTJIqqKMZtr1iM8JVNVH4Jgo_nstWrNHnVOwqVDJDSjQ8uUI17bTmzLCLBE-qLo4N--6hdIRIjhQredVpY',
  portfolioPavilion:
    'https://lh3.googleusercontent.com/aida/ALJJyrDx7aamgvjfGtcJDf4r1UoV0789ZXdHIxvD5WJlQkq9VkUIX5inDEifrd4F6vki4PkPxXZW5z3nud9ogQfCExYZ-rRUgJLQOFB1adYBNTDNWRG8u5P1FMSQCMFqvg6SQrDr6JH11OKBy4GQeMuak1qfozX_dOo6n7zjeeArAUzu4ygHnPRx_5lZFga_nf9TvwyHhxpy4hivFmVcCc-SeqA-G3VNYdd63w1RLisyBVofATOXdsoYLF57dw',
  hero3dModel:
    'https://lh3.googleusercontent.com/aida/ALJJyrDrXVZhJvJ80dLPFxvp6NxU7JHMu8zRLcKc_cPT0MrbpxmE8bkVsOyRYceUP3PU8snB9D4YQ4fRsBOQGkw1U1oA9zBRyUW5jj2JJIdzeGwbtIVwPZJ58hlzLJKu7tkihR70UIICcEaFeqWhJDEo09Ymo6pRWns6ZPyH7PCMZWmh_QvUyvo8kNmjOtIXNub2LNA5DXxJHRhABEv3_hCdePuy4gyXhoqENT5-pDUdY6sRqbUfiY4',
  portfolioInterior:
    'https://lh3.googleusercontent.com/aida/ALJJyrAxva1h0XqCAlrq4kPeKgu9dTgHe4PiRhKOBh63XCO7vqM0HJQ271f22JuPhHcmdduW1aN5NpmkF-NVp3W0RHe3TW_z1shqXWDD92aCUk4KuyWZXmMgdXvdICZNs1ds1hnMW5t_lOh0yXJ16dT9mON32xIY4wZE1ip31Wb-zKd5iCSjxuBNJqoG9k3szNwNIXs2f4qsMK8FvabOLKTEC03ArjEmfF8_J0_E-94Vsdwiu4aJfb2wiJ-b6g',
  heroVillaSunset:
    'https://lh3.googleusercontent.com/aida/ALJJyrD43Cb--O-9DeH5VtsitqjVfGn4F-Qv61xSmieoec2Mifoa3j75SRsvl_VwJwe73Sdce97ZtsH7AUSQlYUmWxItm47RdD8Q3igmPr_E7uByzW7cGP5xF4qoaWLu_mk_wTYIHD1AMiEO8zOic9D4IE7_ZK2KKe8u_dStP6eS0m-uftdZP7iadSyR5Dt1XEhLS6Zn78Eyx6kaFVWI5T3mjhVp5rJDwqTqx37xSKIJHwS8C0dnqDKqCn6Ixw',
  avatarElena:
    'https://lh3.googleusercontent.com/aida/ALJJyrC5xDp8FoiXkDO2xQ2nJXM-fV3ywDgKjxQIT_qo1uVWjWVZjgnvqErzPQvfw1CT3JP-rjuF1ar-o4Jxh3mWxE9DEcOMmoNa9BCco5f4INrAXBnajeqbAt6BF7BV7zKcCrBtAvR9JB6SwnucTPZ-nEqdZaRENRxGoUm3X0JOTSVlMCmQHTJ9kmyppJb_UAqWCPtlY3LEh-sW98JgWYiJGTyuT361xEisUvw621VFEgvk1-BmlQ',
  avatarDavid:
    'https://lh3.googleusercontent.com/aida/ALJJyrBvgqkDGlB-MnZa11cBKn6vZGmaGS7VbBSLP32weE78ksYwJk02lf4VaGWU3yuo3KgV0tkpYyuDZ4NLRZHKvzq052PMRYpM30ka_SmHLxSx3WIg6auAoEuRsoOCkw73VM9OcBnndgcsINURYnZ66N9I5mYSnrEgIz3iF7ssYvvNCLwgVD8S3i-1z4iIxbUTi8J5mvy2hdyEFcB1csCaZDvudzyarSvTAGrjIYFtZtuw1uZB',
  avatarPriya:
    'https://lh3.googleusercontent.com/aida/ALJJyrCLgdMJj4OzEUMpVsWHpLN_WlHmrYPT53yiJV4ifPMHaaRZu7cRcVsorKc9tYZzzRNmO0NXB0-4_3yP0sIJ0_NU1c3jXLLvzgKiZJrEvniqY_h7WEid9l8vhM67t7RLh95UcY3qsGWKKnf9y7Dt2i0raI0D0DF01j6xhrsGmMAFFE6hGlhMoxpfO2GFswhoHwOt9AMeqJAcxbgA8J9OJZuyT66HQS6kUSYr-hDT9unEkizvyQ',
  avatarSofia:
    'https://lh3.googleusercontent.com/aida/ALJJyrBZYzoL_IXDwaghzRkmU9WKKacdUcgAgR1MDiOy92WmYUx7GKSV31CdjHQJDNm8lrsSDN6GG8fkkfBhRYSkx1ydUIXkXa88KG-LebYMwvYpGkVTLaCLqi0w4Q9Wz3wNkDn4y3K_fIn-P2qPBHA-BiP1Pi-wMdSctDGFQwkiUwCbvF1vgW_y24_YKNUDKEr6fgAepfB1wmfgJqdwjauhO5dxpKXdGq5BnzEuuRP0-Rkp9Gzq9w',
};

export const SCREENS: ScreenMeta[] = [
  { id: 'engineering', label: 'Engineering Workspace', group: 'Core Workspaces', icon: 'engineering', subtitle: '6-Discipline Coordination & Sign-Off' },
  { id: 'clash-studio', label: 'Clash Detection (Studio)', group: 'Core Workspaces', icon: 'warning', subtitle: 'Workspace Shell, 3D Viewport & Issue Inspector' },
  { id: 'clash-center', label: 'Clash Detection Center', group: 'Coordination & AI', icon: 'layers', subtitle: 'Multi-Storey BIM Conflict Pins & Tolerance Engine' },
  { id: 'ai-assistant', label: 'AI Building Assistant', group: 'Coordination & AI', icon: 'auto_awesome', subtitle: 'Model-Grounded Architectural Intelligence' },
  { id: 'collaboration', label: 'Collaboration Center', group: 'Coordination & AI', icon: 'forum', subtitle: 'Change Requests, Tasks & Element Threads' },
  { id: 'version-control', label: 'Version Control Center', group: 'Core Workspaces', icon: 'history', subtitle: 'Design Branches, Snapshots & Side-by-Side Diff' },
  { id: 'cost-estimation', label: 'Quantity & Cost Estimation', group: 'Cost & Reporting', icon: 'calculate', subtitle: 'Live Quantity Takeoff & Material Breakdown' },
  { id: 'project-reports', label: 'Project Reports', group: 'Cost & Reporting', icon: 'description', subtitle: '8-Section Printable & Exportable Audit Package' },
  { id: 'marketplace', label: 'Component Marketplace', group: 'Cost & Reporting', icon: 'inventory_2', subtitle: 'LOD 350 Verified BIM Product Catalogue' },
  { id: 'customer-portal', label: 'Customer Portal', group: 'Portals & Admin', icon: 'home', subtitle: 'Client 3D Review & Design Approval' },
  { id: 'campus', label: 'Campus Edition', group: 'Portals & Admin', icon: 'school', subtitle: 'Academic Studio Learning & Critique Hub' },
  { id: 'enterprise-admin', label: 'Enterprise Administration', group: 'Portals & Admin', icon: 'admin_panel_settings', subtitle: 'Tenant Governance, Usage & Audit Ledger' },
  { id: 'org-settings', label: 'Team & Org Settings', group: 'Portals & Admin', icon: 'settings', subtitle: 'Organization Profile, RBAC Matrix & Security' },
];

export const INITIAL_DISCIPLINES: Record<DisciplineName, DisciplineData> = {
  Architecture: {
    owner: 'Lead: Elena Vance, AIA · Studio Principal',
    perm: 'Edit & Sign-Off',
    review: 'Review: Approved · REV 04.2',
    badge: 'Approved',
    focusLabel: 'W-104 · ARCHITECTURAL',
    box: [140, 65, 175, 190],
    items: [
      { id: 'A-101', cat: 'Floor plans', name: 'Level 01 Main Pavilion Plan', specs: [['Sheet Scale', '1 : 50'], ['Gross Area', '149.1 m²'], ['Ceiling Height', '3,600 mm'], ['Revision', 'REV 04.2']] },
      { id: 'W-104', cat: 'Walls', name: 'South Perimeter Limestone Wall', specs: [['Thickness', '240 mm'], ['Fire Rating', '2-Hr UL'], ['Acoustic STC', '54 dB'], ['Finish', 'Honed Travertine']] },
      { id: 'D-101 / WN-101', cat: 'Doors and windows', name: 'Pivot Entry & Curtain Glazing', specs: [['Door Width', '1,200 mm'], ['Glazing Span', '3,800 mm'], ['U-Factor', '0.24 Btu'], ['Frame', 'Muted Bronze']] },
      { id: 'RM-101', cat: 'Room dimensions', name: 'Great Room & Courtyard Zones', specs: [['Great Room', '64.2 m²'], ['Courtyard', '38.5 m²'], ['Culinary', '46.4 m²'], ['Clearance', 'Verified']] },
    ],
    tasks: [
      { title: 'Verify south glazing sill detail', meta: 'Elena Vance · Due Dec 16', status: 'In Review' },
      { title: 'Confirm stair tread nosing spec', meta: 'Marcus Cole · Due Dec 18', status: 'Open' },
    ],
    comments: [
      { author: 'Elena Vance', role: 'Architect', text: 'Limestone coursing aligned with W14x90 mullion grid.' },
      { author: 'David Kim', role: 'Structural', text: 'Confirmed bearing clearance at Grid B-2.' },
    ],
  },
  Structural: {
    owner: 'Lead: David Kim, PE · Structural Partner',
    perm: 'Edit & Sign-Off',
    review: 'Review: In Review · REV 04.2',
    badge: 'In Review',
    focusLabel: 'C-202 · STRUCTURAL STEEL',
    box: [460, 80, 75, 175],
    items: [
      { id: 'C-202', cat: 'Columns', name: 'W14x90 Wide-Flange Steel Column', specs: [['Section', 'W14x90'], ['Yield Strength', '345 MPa'], ['Grid Ref', 'B-2 / C-2'], ['Base Plate', '500 × 500 mm']] },
      { id: 'B-450', cat: 'Beams', name: 'W18x50 Cantilever Roof Girder', specs: [['Span', '9,450 mm'], ['Load Rating', '48.2 kN/m'], ['Camber', '12 mm'], ['Grade', 'ASTM A992']] },
      { id: 'S-220', cat: 'Slabs', name: 'Post-Tensioned Level 02 Slab', specs: [['Thickness', '220 mm'], ['Concrete', '5,000 PSI'], ['Tendon Spacing', '900 mm O.C.'], ['Deflection', 'L/480']] },
      { id: 'F-100', cat: 'Foundations', name: 'Continuous Perimeter Strip Footing', specs: [['Depth', '900 mm'], ['Bearing', '200 kPa'], ['Rebar', '#6 @ 200 mm'], ['Frost Depth', 'Cleared']] },
    ],
    tasks: [
      { title: 'Finalize cantilever girder camber check', meta: 'David Kim · Due Dec 15', status: 'In Review' },
      { title: 'Approve anchor bolt layout Sheet S-201', meta: 'David Kim · Due Dec 17', status: 'Open' },
    ],
    comments: [
      { author: 'David Kim', role: 'Structural', text: 'Zero clashes detected between W18x50 and hydronic risers.' },
    ],
  },
  Electrical: {
    owner: 'Lead: Priya Nair, EE · Electrical Lead',
    perm: 'Edit & Sign-Off',
    review: 'Review: Pending Sign-Off',
    badge: 'Pending',
    focusLabel: 'ELC-120 · LIGHTING & POWER',
    box: [320, 75, 150, 75],
    items: [
      { id: 'ELC-W01', cat: 'Wiring', name: 'Main 400A Sub-Panel Feeder', specs: [['Voltage', '120/240V 1PH'], ['Conduit', 'EMT 50 mm'], ['Load Factor', '74%'], ['Circuit Count', '42']] },
      { id: 'ELC-SW4', cat: 'Switches', name: 'Lutron Architectural Keypad Bus', specs: [['Protocol', 'QS Link'], ['Zones', '16 Dimming'], ['Finish', 'Brushed Bronze'], ['Mounting', '1,200 mm AFF']] },
      { id: 'ELC-L120', cat: 'Lighting', name: 'Recessed 2700K Linear Track', specs: [['Color Temp', '2700K Warm'], ['CRI', '97+'], ['Wattage', '14 W/m'], ['Control', 'DALI-2']] },
      { id: 'ELC-P08', cat: 'Electrical components', name: 'Concealed Floor Receptacle Box', specs: [['Rating', '20A Tamper'], ['Cover', 'Flush Travertine'], ['Location', 'Great Room'], ['GFCI', 'Protected']] },
    ],
    tasks: [
      { title: 'Balance lighting load on Panel LP-1', meta: 'Priya Nair · Due Dec 16', status: 'Open' },
      { title: 'Confirm DALI-2 driver access hatch', meta: 'Priya Nair · Due Dec 19', status: 'Open' },
    ],
    comments: [
      { author: 'Priya Nair', role: 'Electrical', text: 'Recessed track channel depth coordinated with 220mm slab.' },
    ],
  },
  Plumbing: {
    owner: 'Lead: Carlos Mendez · MEP Plumbing',
    perm: 'Edit & Sign-Off',
    review: 'Review: Approved · REV 04.2',
    badge: 'Approved',
    focusLabel: 'PLM-100 · HYDRONIC & SUPPLY',
    box: [510, 175, 140, 85],
    items: [
      { id: 'PLM-WS1', cat: 'Water supply', name: 'Type L Copper Domestic Risers', specs: [['Main Size', '32 mm'], ['Pressure', '65 PSI'], ['Insulation', '19 mm Armaflex'], ['Zones', '4']] },
      { id: 'PLM-DR2', cat: 'Drainage', name: 'Cast Iron Acoustic Stack DWV', specs: [['Diameter', '100 mm'], ['Slope', '2.0%'], ['Venting', 'Wet Vent'], ['Acoustic', 'No-Hub']] },
      { id: 'PLM-100', cat: 'Pipes', name: '8-Zone Hydronic Radiant Manifold', specs: [['Loop Count', '8 Zones'], ['Flow Rate', '14 GPM'], ['Pressure Test', '100 PSI'], ['Cabinet', 'Utility Wall']] },
      { id: 'INT-FX08', cat: 'Fixtures', name: 'Wall-Concealed Bronze Mixer', specs: [['Flow Rate', '1.2 GPM'], ['Finish', 'Brushed Bronze'], ['Valve', 'Ceramic Disc'], ['Count', '6 Units']] },
    ],
    tasks: [
      { title: 'Verify 2% DWV slope under Culinary', meta: 'Carlos Mendez · Due Dec 15', status: 'Done' },
      { title: 'Issue manifold valve schedule', meta: 'Carlos Mendez · Due Dec 17', status: 'Open' },
    ],
    comments: [
      { author: 'Carlos Mendez', role: 'Plumbing', text: 'All hydronic loops pressure-tested in model spec.' },
    ],
  },
  HVAC: {
    owner: 'Lead: Hannah Brooks, PE · Mechanical',
    perm: 'Edit & Sign-Off',
    review: 'Review: In Review · REV 04.2',
    badge: 'In Review',
    focusLabel: 'HVC-400 · LINEAR DIFFUSERS',
    box: [280, 145, 210, 45],
    items: [
      { id: 'HVC-D400', cat: 'Ducts', name: 'Insulated Rectangular Supply Trunk', specs: [['Dimensions', '450 × 200 mm'], ['Airflow', '1,240 CFM'], ['Lining', '25 mm Acoustic'], ['Velocity', '4.2 m/s']] },
      { id: 'HVC-V02', cat: 'Ventilation', name: '2-Slot Architectural Linear Diffuser', specs: [['Length', '2,400 mm'], ['Noise Rating', 'NC-18'], ['Throw', '4.8 m'], ['Finish', 'Matte Navy']] },
      { id: 'HVC-EQ1', cat: 'Equipment', name: 'Variable-Speed Heat Pump Condenser', specs: [['Capacity', '5.0 Ton'], ['SEER2', '21.5'], ['Sound', '52 dBA'], ['Location', 'North Court']] },
    ],
    tasks: [
      { title: 'Check soffit clearance at Stair ST-101', meta: 'Hannah Brooks · Due Dec 16', status: 'In Review' },
    ],
    comments: [
      { author: 'Hannah Brooks', role: 'HVAC', text: 'Linear slot diffusers aligned with ceiling reveal.' },
    ],
  },
  'Interior Design': {
    owner: 'Lead: Sofia Laurent · Interior Director',
    perm: 'Edit & Sign-Off',
    review: 'Review: Approved · REV 04.2',
    badge: 'Approved',
    focusLabel: 'FN-101 · INTERIOR FINISHES',
    box: [360, 185, 190, 75],
    items: [
      { id: 'FN-101', cat: 'Furniture', name: 'Monolithic Travertine Dining Table', specs: [['Dimensions', '2,800 × 1,100 mm'], ['Seating', '10 Persons'], ['Edge', 'Bullnose 20 mm'], ['Weight', '410 kg']] },
      { id: 'MAT-01', cat: 'Materials', name: 'Wide-Plank European White Oak', specs: [['Width', '220 mm'], ['Finish', 'Matte UV Oil'], ['Subfloor', 'Acoustic Mat'], ['Area', '192 m²']] },
      { id: 'FIN-03', cat: 'Finishes', name: 'Honed Roman Travertine Wall Cladding', specs: [['Slab Size', '1,200 × 2,400 mm'], ['Joint', '2 mm Mitered'], ['Sealer', 'Penetrating'], ['Origin', 'Tivoli']] },
      { id: 'LAY-01', cat: 'Room layouts', name: 'Great Room & Culinary Furniture Plan', specs: [['Circulation', '1,200 mm Min'], ['Sightline', 'Courtyard Axis'], ['Status', 'Client Approved'], ['Sheet', 'ID-101']] },
    ],
    tasks: [
      { title: 'Finalize travertine slab lot selection', meta: 'Sofia Laurent · Due Dec 18', status: 'Open' },
    ],
    comments: [
      { author: 'Sofia Laurent', role: 'Interior', text: 'Dining table centered on Courtyard Gallery axis.' },
    ],
  },
};

export const INITIAL_STUDIO_CLASHES: StudioClashItem[] = [
  { id: 'CL-001', title: 'Pipe vs Beam Collision', desc: 'Pipe and beam are intersecting at the ceiling level.', d1: 'Plumbing', d2: 'Structure', loc: 'Ground Floor · Zone A', shortLoc: 'GF · Zone A', comp: 'Pipe Ø100mm & Concrete Beam', sev: 'Critical', status: 'Open', assignee: 'David Kim, PE', notes: '' },
  { id: 'CL-002', title: 'Duct vs Beam', desc: '450mm HVAC supply duct intersects structural concrete girder.', d1: 'HVAC', d2: 'Structure', loc: 'First Floor · Zone B', shortLoc: '1F · Zone B', comp: 'Supply Duct 450mm & Girder B-2', sev: 'Major', status: 'Open', assignee: 'David Kim, PE', notes: '' },
  { id: 'CL-003', title: 'Pipe vs Column', desc: 'Stormwater riser clashes with concrete column reinforcement zone.', d1: 'Plumbing', d2: 'Structure', loc: 'Ground Floor · Zone C', shortLoc: 'GF · Zone C', comp: 'Riser Ø125mm & Column C-04', sev: 'Major', status: 'In Review', assignee: 'Elena Vance, AIA', notes: 'Offset sleeve under review.' },
  { id: 'CL-004', title: 'Furniture vs Wall', desc: 'Built-in credenza overlaps interior partition baseboard.', d1: 'Interior', d2: 'Architecture', loc: 'First Floor · Zone A', shortLoc: '1F · Zone A', comp: 'Millwork FRN-12 & Wall W-204', sev: 'Minor', status: 'Open', assignee: 'Sofia Laurent', notes: '' },
  { id: 'CL-005', title: 'Duct vs Lighting', desc: 'Linear recessed luminaire conflicts with branch ductwork.', d1: 'HVAC', d2: 'Electrical', loc: 'Second Floor · Zone B', shortLoc: '2F · Zone B', comp: 'Branch Duct & DALI-2 Fixture', sev: 'Minor', status: 'Resolved', assignee: 'Priya Nair, EE', notes: 'Shifted branch duct 120mm north.' },
];

export const INITIAL_CENTER_CLASHES: CenterClashItem[] = [
  { id: 'CL-104', title: 'Plumbing Pipe vs Steel Beam', pair: 'Plumbing vs Structure', type: 'Hard Clash', loc: 'Grid B-2 · L2 (+4.15m)', sev: 'Critical', status: 'Open', assignee: 'David Kim, PE', comps: ['PLM-204 · 100 mm Copper Pipe', 'STR-B12 · W18x50 Steel Beam'], desc: '100 mm copper domestic supply line intersects W18x50 structural steel girder web at Level 02 ceiling plenum (42 mm hard overlap).', pinTop: '39%', pinLeft: '36%' },
  { id: 'CL-105', title: 'HVAC Trunk vs Steel Column', pair: 'Structure vs MEP', type: 'Hard Clash', loc: 'Grid C-3 · L2 (+4.40m)', sev: 'Critical', status: 'Open', assignee: 'David Kim, PE', comps: ['HVC-201 · 500×300 Supply Duct', 'STR-C04 · W14x90 Column'], desc: 'Main Level 02 HVAC supply trunk passes through steel column flange at Grid C-3.', pinTop: '20%', pinLeft: '58%' },
  { id: 'CL-106', title: 'Electrical Conduit vs Girder', pair: 'Structure vs MEP', type: 'Hard Clash', loc: 'Grid B-4 · L2 (+3.95m)', sev: 'Critical', status: 'Open', assignee: 'Priya Nair, EE', comps: ['ELC-302 · 50 mm Conduit Bundle', 'STR-B18 · W18x50 Girder'], desc: 'Three parallel high-voltage conduits collide with primary steel girder bottom flange.', pinTop: '50%', pinLeft: '57%' },
  { id: 'CL-107', title: 'HVAC Duct vs Electrical Tray', pair: 'HVAC vs Electrical', type: 'Clearance Issue', loc: 'Grid D-2 · L2 (+4.05m)', sev: 'Major', status: 'Reviewed', assignee: 'Priya Nair, EE', comps: ['HVC-208 · Return Branch', 'ELC-110 · Cable Tray'], desc: 'Clearance between return duct and cable tray is 18 mm (below 50 mm maintenance minimum).', pinTop: '32%', pinLeft: '80%' },
  { id: 'CL-108', title: 'Riser Pipe vs Perimeter Beam', pair: 'Plumbing vs Structure', type: 'Hard Clash', loc: 'Grid B-1 · L1 (+3.10m)', sev: 'Critical', status: 'Open', assignee: 'David Kim, PE', comps: ['PLM-108 · Copper Riser', 'STR-B04 · Perimeter Beam'], desc: 'Vertical plumbing riser intersects Level 01 perimeter steel spandrel beam.', pinTop: '82%', pinLeft: '57%' },
  { id: 'CL-109', title: 'Partition Wall vs Bracing', pair: 'Architecture vs Structure', type: 'Clearance Issue', loc: 'Grid A-2 · L1 (+1.80m)', sev: 'Minor', status: 'Resolved', assignee: 'Elena Vance, AIA', comps: ['W-106 · Interior Partition', 'STR-X02 · Diagonal Brace'], desc: 'Acoustic partition stud framing encroaches on seismic diagonal brace gusset plate.', pinTop: '59%', pinLeft: '23%' },
];

export const INITIAL_MARKETPLACE_PRODUCTS: MarketplaceProduct[] = [
  { id: 'P1', cat: 'Doors and windows', name: 'FWS 50 Curtain Wall Mullion', mfr: 'Schüco', dim: '150 × 50 × 3,600 mm', mat: 'Anodized Aluminum', spec: 'U-Value 0.78 W/m²K', info: 'Thermally broken anodized bronze aluminum facade mullion assembly engineered for desert solar loads and triple low-E glazing.', img: IMAGES.mktWindowMullion, saved: true },
  { id: 'P2', cat: 'Tiles and flooring', name: 'Roman Travertine Honed Slab', mfr: 'Antolini', dim: '1,200 × 600 × 20 mm', mat: 'Natural Limestone', spec: 'R10 Slip Rating', info: 'Vein-cut honed desert travertine architectural slab calibrated for seamless interior-to-terrace floor continuity.', img: IMAGES.mktTravertineSlab, saved: true },
  { id: 'P3', cat: 'Lighting', name: 'Aurelia Linear Brass Pendant', mfr: 'Flos Architectural', dim: '2,400 × 32 × 48 mm', mat: 'Brushed Bronze', spec: '2700K · CRI 95 · DALI-2', info: 'Precision extruded architectural pendant luminaire with glare-free micro-optic diffuser for dining and studio zones.', img: IMAGES.mktPendantBrass, saved: false },
  { id: 'P4', cat: 'Kitchen components', name: 'Monolith Travertine Island', mfr: 'Boffi', dim: '3,200 × 1,050 × 900 mm', mat: 'Travertine & Smoked Oak', spec: 'Integrated Induction', info: 'Monolithic architectural kitchen island module featuring mitered stone apron and concealed oak joinery.', img: IMAGES.mktKitchenIsland, saved: false },
  { id: 'P5', cat: 'Bathroom fixtures', name: 'Vaia Wall-Mount Basin Mixer', mfr: 'Dornbracht', dim: '220 × 185 × 70 mm', mat: 'Dark Platinum Matte', spec: '1.2 GPM · WaterSense', info: 'Concealed architectural brass wall-mount mixer with laminar flow aerator.', img: IMAGES.mktPendantBrass, saved: false },
  { id: 'P6', cat: 'Structural components', name: 'W18x50 Wide-Flange Girder', mfr: 'ArcelorMittal', dim: '457 × 190 × 6,000 mm', mat: 'ASTM A992 Steel', spec: 'Fy 345 MPa · Camber 12mm', info: 'Primary structural steel wide-flange girder pre-cambered for long-span great room framing.', img: IMAGES.mktWindowMullion, saved: false },
  { id: 'P7', cat: 'Furniture', name: 'Desert Pavilion Lounge Bench', mfr: 'Boffi', dim: '2,100 × 750 × 420 mm', mat: 'Oiled Walnut & Bouclé', spec: 'Contract Grade · 180 kg', info: 'Low-profile gallery bench proportioned for double-height living volumes.', img: IMAGES.mktKitchenIsland, saved: false },
  { id: 'P8', cat: 'Building materials', name: 'Rammed Desert Limestone Block', mfr: 'Antolini', dim: '400 × 200 × 200 mm', mat: 'Compressed Limestone', spec: 'Compressive 18 MPa', info: 'High-thermal-mass architectural masonry unit matched to Sonoran Ridge exterior walls.', img: IMAGES.mktTravertineSlab, saved: false },
];

// --- 3. SHARED COMPONENTS ---
interface SafeImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
  fallbackIcon?: string;
}

export function SafeImage({
  src,
  alt,
  className = '',
  fallbackLabel,
  fallbackIcon = 'view_in_ar',
}: SafeImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center gap-gutter-xs bg-navy-20 text-warm-ivory p-gutter-md text-center ${className}`}
      >
        <span className="material-symbols-outlined text-[24px] text-bronze-80" aria-hidden="true">
          {fallbackIcon}
        </span>
        <span className="font-mono text-mono-sm text-bronze-80 uppercase tracking-wider">
          {fallbackLabel || alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

interface WorkspaceSwitcherProps {
  currentScreen: ScreenId;
  onNavigate: (id: ScreenId) => void;
  variant?: 'dark' | 'light';
}

export function BrandLogo({
  onNavigate,
  variant = 'dark',
}: {
  onNavigate: (id: ScreenId) => void;
  variant?: 'dark' | 'light';
}) {
  return (
    <button
      type="button"
      onClick={() => onNavigate('engineering')}
      className={`flex items-center gap-gutter-sm pr-gutter-md border-r whitespace-nowrap shrink-0 cursor-pointer ${
        variant === 'dark' ? 'border-navy-20' : 'border-light-outline-variant'
      }`}
    >
      <span
        className={`w-5 h-5 border flex items-center justify-center rounded-xs ${
          variant === 'dark' ? 'border-muted-bronze' : 'border-light-secondary'
        }`}
      >
        <span
          className={`w-2 h-2 block ${
            variant === 'dark' ? 'bg-muted-bronze' : 'bg-light-secondary'
          }`}
        />
      </span>
      <span
        className={`font-display text-title-lg tracking-wider uppercase ${
          variant === 'dark' ? 'text-white' : 'text-light-primary'
        }`}
      >
        BUILDOS
      </span>
    </button>
  );
}

export function WorkspaceSwitcher({
  currentScreen,
  onNavigate,
  variant = 'dark',
}: WorkspaceSwitcherProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    if (open) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [open]);

  const groups: Array<
    'Core Workspaces' | 'Coordination & AI' | 'Cost & Reporting' | 'Portals & Admin'
  > = ['Core Workspaces', 'Coordination & AI', 'Cost & Reporting', 'Portals & Admin'];

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className={`inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-xs font-label text-label-sm uppercase whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
          variant === 'dark'
            ? 'bg-navy-20 border border-muted-bronze/60 text-warm-ivory hover:text-white hover:border-muted-bronze'
            : 'bg-light-surface-container-low border border-light-outline-variant text-light-on-surface hover:border-light-secondary'
        }`}
      >
        <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
          apps
        </span>
        <span>Modules (13)</span>
        <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
          {open ? 'expand_less' : 'expand_more'}
        </span>
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-[320px] sm:w-[540px] bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant rounded-xs shadow-lg z-50 p-gutter-md">
          <div className="flex items-center justify-between border-b border-light-outline-variant pb-gutter-xs mb-gutter-sm">
            <span className="font-label text-label-md uppercase text-bronze-40">
              BUILDOS Unified Suite
            </span>
            <span className="font-mono text-mono-sm text-light-outline">
              SONORAN RIDGE · REV 04.2
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md max-h-[70vh] overflow-y-auto">
            {groups.map((grp) => (
              <div key={grp} className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm uppercase text-light-outline">
                  {grp}
                </span>
                <div className="flex flex-col gap-1">
                  {SCREENS.filter((s) => s.group === grp).map((s) => {
                    const active = s.id === currentScreen;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => {
                          onNavigate(s.id);
                          setOpen(false);
                        }}
                        className={`w-full text-left px-gutter-sm py-gutter-xs rounded-xs border flex items-center gap-gutter-sm transition-colors cursor-pointer ${
                          active
                            ? 'bg-ivory-95 border-light-secondary text-light-on-surface'
                            : 'bg-light-surface-container-low border-light-outline-variant hover:border-light-secondary text-light-on-surface'
                        }`}
                      >
                        <span
                          className={`material-symbols-outlined text-[16px] shrink-0 ${
                            active ? 'text-bronze-40' : 'text-light-outline'
                          }`}
                          aria-hidden="true"
                        >
                          {s.icon}
                        </span>
                        <div className="min-w-0 flex-1">
                          <span className="font-body text-body-sm block truncate">
                            {s.label}
                          </span>
                          <span className="font-mono text-mono-sm text-light-outline block truncate">
                            {s.subtitle}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// --- 4. ALL 13 WORKSPACE SCREENS ---

// [src/screens/EngineeringWorkspaceScreen.tsx]
const DISCIPLINES: { name: DisciplineName; icon: string }[] = [
  { name: 'Architecture', icon: 'architecture' },
  { name: 'Structural', icon: 'view_column' },
  { name: 'Electrical', icon: 'bolt' },
  { name: 'Plumbing', icon: 'plumbing' },
  { name: 'HVAC', icon: 'air' },
  { name: 'Interior Design', icon: 'chair' },
];

export function EngineeringWorkspaceScreen({
  onNavigate,
}: {
  onNavigate: (id: ScreenId) => void;
}) {
  const [data, setData] = useState<Record<DisciplineName, DisciplineData>>(INITIAL_DISCIPLINES);
  const [activeDisc, setActiveDisc] = useState<DisciplineName>('Architecture');
  const [activeItemIdx, setActiveItemIdx] = useState(0);
  const [commentText, setCommentText] = useState('');

  const d = data[activeDisc];
  const activeItem = d.items[activeItemIdx] || d.items[0];
  const [bx, by, bw, bh] = d.box;

  function handleSelectDisc(disc: DisciplineName) {
    setActiveDisc(disc);
    setActiveItemIdx(0);
  }

  function handlePostComment() {
    const txt = commentText.trim();
    if (!txt) return;
    setData((prev) => ({
      ...prev,
      [activeDisc]: {
        ...prev[activeDisc],
        comments: [
          ...prev[activeDisc].comments,
          { author: 'You', role: activeDisc, text: txt },
        ],
      },
    }));
    setCommentText('');
  }

  function handleSignOff() {
    setData((prev) => ({
      ...prev,
      [activeDisc]: {
        ...prev[activeDisc],
        badge: 'Approved',
        review: 'Review: Approved · REV 04.2',
      },
    }));
  }

  function handleToggleTaskStatus(idx: number) {
    setData((prev) => {
      const updatedTasks = prev[activeDisc].tasks.map((t, i) => {
        if (i !== idx) return t;
        const nextStatus = t.status === 'Done' ? 'Open' : t.status === 'Open' ? 'In Review' : 'Done';
        return { ...t, status: nextStatus };
      });
      return {
        ...prev,
        [activeDisc]: { ...prev[activeDisc], tasks: updatedTasks },
      };
    });
  }

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top Engineering Utility Bar + 6-Discipline Navigation */}
      <header className="bg-light-primary text-light-on-primary border-b border-navy-20">
        <div className="px-gutter-md py-gutter-sm flex flex-wrap items-center justify-between gap-gutter-md border-b border-navy-20">
          <div className="flex items-center gap-gutter-md">
            <BrandLogo onNavigate={onNavigate} variant="dark" />
            <div className="flex items-center gap-gutter-sm">
              <span className="font-body text-title-sm text-white">
                Engineering Workspace
              </span>
              <span className="hidden sm:inline font-mono text-mono-sm text-bronze-80">
                SONORAN RIDGE · REV 04.2
              </span>
            </div>
          </div>

          <div className="flex items-center gap-gutter-sm">
            <button
              type="button"
              onClick={() => onNavigate('version-control')}
              className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs bg-navy-20 border border-navy-20 text-warm-ivory hover:text-white rounded-xs font-label text-label-sm uppercase whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                grid_view
              </span>
              <span>2D / Revisions</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('clash-studio')}
              className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs bg-navy-20 border border-navy-20 text-warm-ivory hover:text-white rounded-xs font-label text-label-sm uppercase whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                view_in_ar
              </span>
              <span>3D Clash Studio</span>
            </button>
            <WorkspaceSwitcher currentScreen="engineering" onNavigate={onNavigate} variant="dark" />
          </div>
        </div>

        {/* 6-Discipline Main Navigation */}
        <nav
          aria-label="Engineering disciplines"
          className="px-gutter-md py-gutter-xs flex items-center gap-gutter-xs overflow-x-auto bg-navy-20"
        >
          {DISCIPLINES.map((disc) => {
            const active = disc.name === activeDisc;
            return (
              <button
                key={disc.name}
                type="button"
                onClick={() => handleSelectDisc(disc.name)}
                className={`inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-xs font-label text-label-sm uppercase whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  active
                    ? 'bg-light-secondary text-light-on-secondary'
                    : 'text-warm-ivory hover:text-white'
                }`}
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  {disc.icon}
                </span>
                <span>{disc.name}</span>
              </button>
            );
          })}
        </nav>
      </header>

      {/* Main 3-Pane Multidisciplinary Engineering Workspace */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 bg-light-surface">
        {/* Left Panel: Discipline-Specific Component Panel + Ownership & Permissions */}
        <aside className="lg:col-span-3 bg-light-surface-container-lowest border-b lg:border-b-0 lg:border-r border-light-outline-variant flex flex-col">
          <div className="px-gutter-md py-gutter-sm border-b border-light-outline-variant flex items-center justify-between">
            <span className="font-label text-label-md uppercase text-light-on-surface">
              {activeDisc} Components
            </span>
            <span className="font-mono text-mono-sm text-bronze-40 tabular-nums">
              {d.items.length} GROUPS
            </span>
          </div>

          {/* Team Ownership & Permissions Banner */}
          <div className="p-gutter-md bg-light-surface-container-low border-b border-light-outline-variant flex flex-col gap-gutter-xs">
            <div className="flex items-center justify-between gap-gutter-xs">
              <span className="font-label text-label-sm uppercase text-light-outline">
                Team Ownership
              </span>
              <span className="inline-flex items-center gap-gutter-xs px-gutter-xs py-gutter-xs bg-light-surface-container border border-light-outline-variant rounded-xs font-mono text-mono-sm text-light-on-surface">
                <span className="material-symbols-outlined text-[13px]" aria-hidden="true">
                  edit
                </span>
                {d.perm}
              </span>
            </div>
            <p className="font-body text-body-sm text-light-on-surface">{d.owner}</p>
          </div>

          {/* Discipline-Specific Component List */}
          <div className="p-gutter-sm flex flex-col gap-gutter-xs overflow-y-auto">
            {d.items.map((it, idx) => {
              const selected = idx === activeItemIdx;
              return (
                <button
                  key={it.id}
                  type="button"
                  onClick={() => setActiveItemIdx(idx)}
                  className={`w-full text-left p-gutter-sm rounded-xs border flex flex-col gap-gutter-xs cursor-pointer transition-colors ${
                    selected
                      ? 'bg-light-surface-container border-muted-bronze'
                      : 'bg-light-surface-container-low border-light-outline-variant hover:border-light-primary'
                  }`}
                >
                  <div className="flex items-center justify-between gap-gutter-xs">
                    <span className="font-label text-label-sm uppercase text-bronze-40">
                      {it.cat}
                    </span>
                    <span className="font-mono text-mono-sm text-light-outline tabular-nums">
                      {it.id}
                    </span>
                  </div>
                  <span className="font-body text-body-sm text-light-on-surface">{it.name}</span>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Center: Shared Building Model Preview + Assigned Tasks & Related Comments */}
        <main className="lg:col-span-6 p-gutter-md flex flex-col gap-gutter-md">
          {/* Shared Building Model Preview Card */}
          <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs overflow-hidden flex flex-col">
            <div className="px-gutter-md py-gutter-sm bg-light-surface-container-low border-b border-light-outline-variant flex flex-wrap items-center justify-between gap-gutter-sm">
              <div className="flex items-center gap-gutter-sm">
                <span className="font-label text-label-md uppercase text-light-on-surface">
                  Shared Building Model Preview
                </span>
                <span className="font-mono text-mono-sm text-bronze-40">
                  LAYER: {activeDisc.toUpperCase()}
                </span>
              </div>
              <span className="px-gutter-sm py-gutter-xs bg-light-surface-container border border-muted-bronze rounded-xs font-mono text-mono-sm text-light-on-surface">
                {d.review}
              </span>
            </div>

            <div className="relative bg-white">
              <SafeImage
                src={IMAGES.bim3dCutaway}
                alt="Shared canonical 3D building model preview"
                className="w-full h-72 object-cover block"
                fallbackLabel={`3D MODEL · ${activeDisc}`}
              />
              {/* Discipline-Specific Overlay Callout */}
              <svg
                viewBox="0 0 800 320"
                className="absolute inset-0 w-full h-full pointer-events-none"
              >
                <rect
                  x={bx}
                  y={by}
                  width={bw}
                  height={bh}
                  fill="#B18B60"
                  fillOpacity="0.14"
                  stroke="#B18B60"
                  strokeWidth="2"
                />
                <rect x={bx} y={by - 23} width={Math.max(bw, 175)} height="20" fill="#172A35" />
                <text
                  x={bx + Math.max(bw, 175) / 2}
                  y={by - 9}
                  textAnchor="middle"
                  fontFamily="Spline Sans Mono, monospace"
                  fontSize="10"
                  fill="#FFFFFF"
                >
                  {d.focusLabel}
                </text>
              </svg>
            </div>
          </section>

          {/* Assigned Tasks & Related Comments */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
            {/* Assigned Tasks */}
            <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm">
              <div className="flex items-center justify-between border-b border-light-outline-variant pb-gutter-xs">
                <span className="font-label text-label-md uppercase text-light-on-surface">
                  Assigned Tasks
                </span>
                <span className="font-mono text-mono-sm text-light-outline tabular-nums">
                  {d.tasks.length} ACTIVE
                </span>
              </div>
              <div className="flex flex-col divide-y divide-light-outline-variant">
                {d.tasks.map((t, idx) => (
                  <div
                    key={t.title}
                    className="py-gutter-xs flex items-center justify-between gap-gutter-sm"
                  >
                    <div>
                      <p className="font-body text-body-sm text-light-on-surface">{t.title}</p>
                      <span className="font-mono text-mono-sm text-light-outline">{t.meta}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleToggleTaskStatus(idx)}
                      title="Click to cycle task status"
                      className={`px-gutter-xs py-gutter-xs border rounded-xs font-mono text-mono-sm whitespace-nowrap shrink-0 cursor-pointer ${
                        t.status === 'Done'
                          ? 'bg-success text-on-success border-success'
                          : 'bg-light-surface-container-low border-light-outline-variant text-light-on-surface hover:border-light-secondary'
                      }`}
                    >
                      {t.status}
                    </button>
                  </div>
                ))}
              </div>
            </section>

            {/* Related Comments */}
            <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm">
              <div className="flex items-center justify-between border-b border-light-outline-variant pb-gutter-xs">
                <span className="font-label text-label-md uppercase text-light-on-surface">
                  Related Comments
                </span>
                <span className="font-mono text-mono-sm text-light-outline">THREAD</span>
              </div>
              <div className="flex flex-col gap-gutter-sm">
                {d.comments.map((c, idx) => (
                  <div
                    key={`${c.author}-${idx}`}
                    className="p-gutter-sm bg-light-surface-container-low border border-light-outline-variant rounded-xs"
                  >
                    <div className="flex items-center justify-between mb-gutter-xs">
                      <span className="font-body text-body-sm text-light-on-surface">
                        {c.author}
                      </span>
                      <span className="font-mono text-mono-sm text-bronze-40">{c.role}</span>
                    </div>
                    <p className="font-body text-body-sm text-light-on-surface-variant">{c.text}</p>
                  </div>
                ))}
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handlePostComment();
                }}
                className="mt-auto pt-gutter-xs flex items-center gap-gutter-xs"
              >
                <input
                  type="text"
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder="Add review note..."
                  className="flex-1 px-gutter-sm py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-sm text-light-on-surface focus:outline-none focus:border-light-primary"
                />
                <button
                  type="submit"
                  aria-label="Post review comment"
                  className="px-gutter-sm py-gutter-xs bg-light-primary text-light-on-primary rounded-xs hover:bg-navy-20 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                    send
                  </span>
                </button>
              </form>
            </section>
          </div>
        </main>

        {/* Right Panel: Properties Inspector & Engineering Review State */}
        <aside className="lg:col-span-3 bg-light-surface-container-lowest border-t lg:border-t-0 lg:border-l border-light-outline-variant flex flex-col">
          <div className="px-gutter-md py-gutter-sm border-b border-light-outline-variant flex items-center justify-between">
            <span className="font-label text-label-md uppercase text-light-on-surface">
              Properties Inspector
            </span>
            <span className="font-mono text-mono-sm text-bronze-40 tabular-nums">
              {activeItem.id}
            </span>
          </div>

          <div className="p-gutter-md flex flex-col gap-gutter-md">
            <div className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm uppercase text-bronze-40">
                {`${activeDisc} · ${activeItem.cat}`.toUpperCase()}
              </span>
              <h2 className="font-headline text-headline-sm text-light-on-surface">
                {activeItem.name}
              </h2>
            </div>

            {/* Specification Table */}
            <div className="border-t border-light-outline-variant pt-gutter-sm flex flex-col divide-y divide-light-outline-variant">
              {activeItem.specs.map(([k, v]) => (
                <div key={k} className="py-gutter-xs flex items-center justify-between gap-gutter-sm">
                  <span className="font-body text-body-sm text-light-outline">{k}</span>
                  <span className="font-mono text-mono-sm text-light-on-surface tabular-nums">
                    {v}
                  </span>
                </div>
              ))}
            </div>

            {/* Engineering Review Sign-Off */}
            <div className="border-t border-light-outline-variant pt-gutter-md flex flex-col gap-gutter-sm">
              <span className="font-label text-label-sm uppercase text-light-outline">
                Engineering Review State
              </span>
              <div className="p-gutter-sm bg-light-surface-container-low border border-light-outline-variant rounded-xs flex items-center justify-between">
                <span className="font-body text-body-sm text-light-on-surface">Current Status</span>
                <span
                  className={`font-mono text-mono-sm ${
                    d.badge === 'Approved' ? 'text-success' : 'text-bronze-40'
                  }`}
                >
                  {d.badge}
                </span>
              </div>
              <button
                type="button"
                onClick={handleSignOff}
                className="w-full inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-sm bg-light-primary text-light-on-primary rounded-sm border border-light-primary hover:bg-navy-20 transition-colors cursor-pointer"
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  verified_user
                </span>
                <span className="font-label text-label-lg uppercase">
                  {d.badge === 'Approved' ? 'Discipline Signed Off' : 'Sign Off Discipline'}
                </span>
              </button>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

// [src/screens/ClashDetectionStudioScreen.tsx]
const SIDEBAR_NAV: { label: string; icon: string; screen: ScreenId }[] = [
  { label: 'Dashboard', icon: 'home', screen: 'customer-portal' },
  { label: 'Projects', icon: 'folder', screen: 'campus' },
  { label: 'Design Studio', icon: 'architecture', screen: 'marketplace' },
  { label: '3D Workspace', icon: 'view_in_ar', screen: 'clash-center' },
  { label: 'Engineering', icon: 'engineering', screen: 'engineering' },
  { label: 'Collaboration', icon: 'group', screen: 'collaboration' },
  { label: 'Clash Detection', icon: 'warning', screen: 'clash-studio' },
  { label: 'AI Assistant', icon: 'auto_awesome', screen: 'ai-assistant' },
  { label: 'Version History', icon: 'history', screen: 'version-control' },
  { label: 'Reports', icon: 'description', screen: 'project-reports' },
];

export function ClashDetectionStudioScreen({
  onNavigate,
}: {
  onNavigate: (id: ScreenId) => void;
}) {
  const [clashes, setClashes] = useState<StudioClashItem[]>(INITIAL_STUDIO_CLASHES);
  const [selectedId, setSelectedId] = useState('CL-001');
  const [tab, setTab] = useState<'All' | 'Open' | 'Resolved'>('All');
  const [search, setSearch] = useState('');
  const [activeTool, setActiveTool] = useState<'select' | 'section' | 'orbit' | 'zoom' | 'fit'>('select');
  const [viewAngle, setViewAngle] = useState<'TOP · FRONT · RIGHT' | 'ISO · LEVEL 02' | 'SECTION · GRID B-2'>('TOP · FRONT · RIGHT');
  const [isolated, setIsolated] = useState(false);
  const [reportMsg, setReportMsg] = useState<string | null>(null);

  const q = search.trim().toLowerCase();
  const filtered = clashes.filter((x) => {
    const mt =
      tab === 'All' ||
      (tab === 'Open' && x.status !== 'Resolved') ||
      (tab === 'Resolved' && x.status === 'Resolved');
    const mq =
      !q ||
      x.id.toLowerCase().includes(q) ||
      x.title.toLowerCase().includes(q) ||
      x.d1.toLowerCase().includes(q) ||
      x.d2.toLowerCase().includes(q);
    return mt && mq;
  });

  const cur = clashes.find((x) => x.id === selectedId) || clashes[0];
  const openCount = clashes.filter((c) => c.status !== 'Resolved').length;
  const criticalCount = clashes.filter((c) => c.sev === 'Critical' && c.status !== 'Resolved').length;
  const majorCount = clashes.filter((c) => c.sev === 'Major' && c.status !== 'Resolved').length;
  const resolvedCount = clashes.filter((c) => c.status === 'Resolved').length;

  function sevBadge(s: StudioClashItem['sev']) {
    if (s === 'Critical') return 'bg-error text-on-error';
    if (s === 'Major') return 'bg-warning text-on-warning';
    return 'bg-light-surface-container text-light-on-surface border border-light-outline-variant';
  }

  function updateCur(patch: Partial<StudioClashItem>) {
    setClashes((prev) => prev.map((c) => (c.id === cur.id ? { ...c, ...patch } : c)));
  }

  function handleExportCsv() {
    const header = 'ID,Title,Disciplines,Location,Severity,Status,Assignee\n';
    const body = clashes
      .map((c) => `${c.id},"${c.title}","${c.d1} / ${c.d2}","${c.loc}",${c.sev},${c.status},"${c.assignee}"`)
      .join('\n');
    const blob = new Blob([header + body], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'buildos-clash-studio-report.csv';
    a.click();
    URL.revokeObjectURL(url);
    setReportMsg('Report exported');
  }

  return (
    <div className="min-h-screen flex flex-col lg:flex-row">
      {/* Left Persistent Deep Navy Navigation Sidebar */}
      <aside className="lg:w-56 xl:w-60 bg-light-primary text-light-on-primary border-b lg:border-b-0 lg:border-r border-navy-20 flex flex-col justify-between shrink-0">
        <div className="flex flex-col">
          <button
            type="button"
            onClick={() => onNavigate('engineering')}
            className="px-gutter-md py-gutter-md border-b border-navy-20 flex items-center gap-gutter-sm text-left cursor-pointer"
          >
            <span className="w-5 h-5 border border-muted-bronze flex items-center justify-center rounded-xs">
              <span className="w-2 h-2 bg-muted-bronze block" />
            </span>
            <span className="font-display text-title-lg tracking-wider uppercase text-white">
              BUILDOS
            </span>
          </button>

          <nav
            aria-label="Workspace Navigation"
            className="p-gutter-sm flex flex-row lg:flex-col gap-gutter-xs overflow-x-auto"
          >
            {SIDEBAR_NAV.map((item) => {
              const active = item.screen === 'clash-studio';
              return (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => onNavigate(item.screen)}
                  aria-current={active ? 'page' : undefined}
                  className={`flex items-center gap-gutter-sm px-gutter-sm py-gutter-xs rounded-xs font-body text-body-sm whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    active
                      ? 'bg-light-secondary text-light-on-secondary'
                      : 'text-warm-ivory hover:bg-navy-20 hover:text-white'
                  }`}
                >
                  <span className="material-symbols-outlined text-[17px]" aria-hidden="true">
                    {item.icon}
                  </span>
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Editorial Promo Card (Desktop) */}
        <div className="hidden lg:block p-gutter-sm">
          <div className="relative rounded-xs overflow-hidden border border-navy-20 bg-navy-10">
            <SafeImage
              src={IMAGES.heroResidenceTwilight}
              alt="Sonoran Ridge Twilight Architecture"
              className="w-full h-36 object-cover opacity-50 block"
              fallbackLabel="Sonoran Ridge"
            />
            <div className="p-gutter-sm bg-navy-10 border-t border-navy-20 flex flex-col gap-gutter-xs">
              <p className="font-headline text-title-sm text-white text-balance">
                Build Smarter. Together.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('customer-portal')}
                className="text-left font-label text-label-sm uppercase text-bronze-80 hover:text-white cursor-pointer"
              >
                Client Portal →
              </button>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Breadcrumb, Search & User Bar */}
        <header className="bg-light-surface-container-lowest border-b border-light-outline-variant px-gutter-md py-gutter-sm flex flex-wrap items-center justify-between gap-gutter-md">
          <nav
            aria-label="Breadcrumb"
            className="flex items-center gap-gutter-xs font-body text-body-sm text-light-outline"
          >
            <button
              type="button"
              onClick={() => onNavigate('campus')}
              className="hover:text-light-on-surface cursor-pointer"
            >
              Projects
            </button>
            <span>›</span>
            <button
              type="button"
              onClick={() => onNavigate('engineering')}
              className="hover:text-light-on-surface cursor-pointer"
            >
              Sonoran Ridge Residence
            </button>
            <span>›</span>
            <span className="text-light-on-surface">Clash Detection</span>
          </nav>

          <div className="flex items-center gap-gutter-md flex-1 max-w-md">
            <div className="relative w-full">
              <span
                className="material-symbols-outlined text-[16px] text-light-outline absolute left-2.5 top-2.5"
                aria-hidden="true"
              >
                search
              </span>
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search issues, components..."
                className="w-full pl-8 pr-gutter-sm py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-sm text-light-on-surface focus:outline-none focus:border-light-primary"
              />
            </div>
          </div>

          <div className="flex items-center gap-gutter-sm">
            <WorkspaceSwitcher currentScreen="clash-studio" onNavigate={onNavigate} variant="light" />
            <button
              type="button"
              onClick={() => onNavigate('collaboration')}
              aria-label="Open Notifications in Collaboration Center"
              className="relative p-gutter-xs border border-light-outline-variant rounded-xs bg-light-surface-container-low text-light-on-surface cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                notifications
              </span>
              <span className="absolute -top-1 -right-1 w-4 h-4 bg-error text-on-error rounded-full font-mono text-mono-sm flex items-center justify-center tabular-nums">
                3
              </span>
            </button>
            <SafeImage
              src={IMAGES.avatarDavid}
              alt="David Kim, PE"
              className="w-8 h-8 rounded-full object-cover border border-light-outline-variant"
              fallbackLabel="DK"
            />
          </div>
        </header>

        {/* Workspace Body */}
        <main className="flex-1 p-gutter-md flex flex-col gap-gutter-md bg-light-surface">
          {/* Title + KPI Stat Boxes + Generate Report */}
          <div className="flex flex-wrap items-center justify-between gap-gutter-md">
            <div>
              <h1 className="font-headline text-headline-md text-light-on-surface">
                Clash Detection
              </h1>
              <p className="font-body text-body-sm text-light-outline text-pretty">
                Identify and resolve geometric conflicts across disciplines (coordination only — not structural or code approval)
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-gutter-sm">
              <div className="px-gutter-sm py-gutter-xs bg-light-surface-container-lowest border border-light-outline-variant rounded-xs flex items-center gap-gutter-sm">
                <span className="material-symbols-outlined text-[18px] text-light-primary" aria-hidden="true">
                  view_in_ar
                </span>
                <div>
                  <span className="font-label text-label-sm uppercase text-light-outline block">
                    Total Issues
                  </span>
                  <span className="font-mono text-mono-md text-light-on-surface tabular-nums">
                    {19 + clashes.length}
                  </span>
                </div>
              </div>
              <div className="px-gutter-sm py-gutter-xs bg-light-surface-container-lowest border border-light-outline-variant rounded-xs flex items-center gap-gutter-sm">
                <span className="material-symbols-outlined text-[18px] text-error" aria-hidden="true">
                  warning
                </span>
                <div>
                  <span className="font-label text-label-sm uppercase text-light-outline block">
                    Critical
                  </span>
                  <span className="font-mono text-mono-md text-error tabular-nums">
                    {7 + criticalCount}
                  </span>
                </div>
              </div>
              <div className="px-gutter-sm py-gutter-xs bg-light-surface-container-lowest border border-light-outline-variant rounded-xs flex items-center gap-gutter-sm">
                <span className="material-symbols-outlined text-[18px] text-warning" aria-hidden="true">
                  error_outline
                </span>
                <div>
                  <span className="font-label text-label-sm uppercase text-light-outline block">
                    Major
                  </span>
                  <span className="font-mono text-mono-md text-warning tabular-nums">
                    {8 + majorCount}
                  </span>
                </div>
              </div>
              <div className="px-gutter-sm py-gutter-xs bg-light-surface-container-lowest border border-light-outline-variant rounded-xs flex items-center gap-gutter-sm">
                <span className="material-symbols-outlined text-[18px] text-success" aria-hidden="true">
                  check_circle
                </span>
                <div>
                  <span className="font-label text-label-sm uppercase text-light-outline block">
                    Resolved
                  </span>
                  <span className="font-mono text-mono-md text-success tabular-nums">
                    {5 + resolvedCount}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm bg-light-secondary text-light-on-secondary hover:bg-bronze-80 rounded-xs font-label text-label-md uppercase cursor-pointer"
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  download
                </span>
                <span>{reportMsg || 'Generate Report'}</span>
              </button>
            </div>
          </div>

          {/* Main 3-Column Coordination Grid */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-gutter-md items-stretch">
            {/* Left: Issue List with Thumbnails */}
            <section className="xl:col-span-3 bg-light-surface-container-lowest border border-light-outline-variant rounded-xs flex flex-col">
              <div className="px-gutter-sm pt-gutter-sm border-b border-light-outline-variant flex items-center gap-gutter-sm">
                {(['All', 'Open', 'Resolved'] as const).map((t) => {
                  const act = tab === t;
                  const count =
                    t === 'All' ? clashes.length : t === 'Open' ? openCount : resolvedCount;
                  return (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setTab(t)}
                      className={`pb-gutter-xs border-b-2 font-body text-body-sm whitespace-nowrap cursor-pointer ${
                        act
                          ? 'border-light-secondary text-light-on-surface'
                          : 'border-transparent text-light-outline hover:text-light-on-surface'
                      }`}
                    >
                      {t === 'All' ? `All (${count})` : `${t} (${count})`}
                    </button>
                  );
                })}
              </div>

              <div className="p-gutter-sm border-b border-light-outline-variant flex items-center gap-gutter-xs">
                <div className="relative flex-1">
                  <span
                    className="material-symbols-outlined text-[15px] text-light-outline absolute left-2 top-2"
                    aria-hidden="true"
                  >
                    search
                  </span>
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search issues..."
                    className="w-full pl-7 pr-gutter-xs py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-sm text-light-on-surface focus:outline-none focus:border-light-primary"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  aria-label="Reset search filter"
                  className="p-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs text-light-on-surface cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                    filter_alt
                  </span>
                </button>
              </div>

              <div className="p-gutter-sm flex flex-col gap-gutter-xs">
                {filtered.map((x) => {
                  const active = x.id === cur.id;
                  return (
                    <button
                      key={x.id}
                      type="button"
                      onClick={() => setSelectedId(x.id)}
                      className={`w-full text-left p-gutter-xs border rounded-xs flex items-center gap-gutter-sm transition-colors cursor-pointer ${
                        active
                          ? 'bg-ivory-95 border-light-secondary'
                          : 'bg-light-surface-container-low border-light-outline-variant hover:bg-light-surface-container'
                      }`}
                    >
                      <SafeImage
                        src={IMAGES.clashMepBeam}
                        alt={x.title}
                        className="w-12 h-10 object-cover rounded-xs border border-light-outline-variant shrink-0"
                        fallbackLabel={x.id}
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-gutter-xs">
                          <span className="font-mono text-mono-sm text-light-on-surface tabular-nums">
                            {x.id}
                          </span>
                          <span
                            className={`px-gutter-xs rounded-xs font-label text-label-sm uppercase ${sevBadge(
                              x.sev
                            )}`}
                          >
                            {x.sev}
                          </span>
                        </div>
                        <span className="font-body text-body-sm text-light-on-surface block truncate">
                          {x.title}
                        </span>
                        <span className="font-mono text-mono-sm text-light-outline block">
                          {x.loc}
                        </span>
                      </div>
                    </button>
                  );
                })}
                {filtered.length === 0 && (
                  <p className="p-gutter-md font-body text-body-sm text-light-outline text-center">
                    No matching clashes.
                  </p>
                )}
              </div>
            </section>

            {/* Center: 3D MEP & Structural Clash Viewport */}
            <section className="xl:col-span-6 bg-navy-10 border border-light-outline-variant rounded-xs relative overflow-hidden min-h-[380px] flex flex-col justify-between">
              <SafeImage
                src={IMAGES.clashMepBeam}
                alt="3D MEP and Structural Clash Viewport"
                className={`w-full h-full object-cover absolute inset-0 transition-transform duration-200 ${
                  activeTool === 'zoom' ? 'scale-110' : 'scale-100'
                } ${isolated ? 'brightness-110 contrast-115' : ''}`}
                fallbackLabel="3D CLASH VIEWPORT"
              />

              {/* Left Vertical CAD Toolstrip & View Cube */}
              <div className="relative z-10 p-gutter-sm flex items-start justify-between">
                <div className="flex flex-col gap-gutter-xs bg-light-primary border border-navy-20 p-gutter-xs rounded-xs">
                  {(
                    [
                      ['select', 'near_me', 'Select'],
                      ['section', 'deployed_code', 'Section Box'],
                      ['orbit', '360', 'Orbit'],
                      ['zoom', 'zoom_in', 'Zoom'],
                      ['fit', 'fit_screen', 'Fit View'],
                    ] as const
                  ).map(([id, icon, label]) => (
                    <button
                      key={id}
                      type="button"
                      aria-label={label}
                      onClick={() => setActiveTool(id)}
                      className={`p-gutter-xs rounded-xs cursor-pointer ${
                        activeTool === id
                          ? 'bg-light-secondary text-light-on-secondary'
                          : 'text-warm-ivory hover:text-white'
                      }`}
                    >
                      <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                        {icon}
                      </span>
                    </button>
                  ))}
                </div>

                {/* Top-Right 3D View Cube */}
                <button
                  type="button"
                  onClick={() =>
                    setViewAngle((v) =>
                      v === 'TOP · FRONT · RIGHT'
                        ? 'ISO · LEVEL 02'
                        : v === 'ISO · LEVEL 02'
                        ? 'SECTION · GRID B-2'
                        : 'TOP · FRONT · RIGHT'
                    )
                  }
                  className="px-gutter-sm py-gutter-xs bg-light-primary border border-navy-20 rounded-xs text-center cursor-pointer"
                >
                  <span className="font-mono text-mono-sm text-bronze-80 block">VIEW CUBE</span>
                  <span className="font-mono text-mono-sm text-white">{viewAngle}</span>
                </button>
              </div>

              {/* Active Clash Zone Callout */}
              <div className="relative z-10 flex items-center justify-center my-auto pointer-events-none">
                <div className="flex items-center gap-gutter-sm">
                  <div className="w-24 h-24 border-2 border-error bg-error/25 rounded-xs" />
                  <div className="px-gutter-sm py-gutter-xs bg-error text-on-error border border-white rounded-xs inline-flex items-center gap-gutter-xs">
                    <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                      warning
                    </span>
                    <span className="font-label text-label-sm uppercase">
                      Clash Detected · {cur.id}
                    </span>
                  </div>
                </div>
              </div>

              {/* Bottom Floating Viewport Bar */}
              <div className="relative z-10 p-gutter-sm flex justify-center">
                <div className="inline-flex items-center gap-gutter-xs bg-light-primary border border-navy-20 px-gutter-sm py-gutter-xs rounded-xs">
                  <button
                    type="button"
                    aria-label="Home View"
                    onClick={() => {
                      setActiveTool('fit');
                      setIsolated(false);
                    }}
                    className="p-gutter-xs text-warm-ivory hover:text-white cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                      home
                    </span>
                  </button>
                  <button
                    type="button"
                    aria-label="Isolate"
                    onClick={() => setIsolated((v) => !v)}
                    className={`p-gutter-xs cursor-pointer ${
                      isolated ? 'text-bronze-80' : 'text-warm-ivory hover:text-white'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                      visibility_off
                    </span>
                  </button>
                  <button
                    type="button"
                    aria-label="Open Multi-Storey Clash Center"
                    onClick={() => onNavigate('clash-center')}
                    className="p-gutter-xs text-warm-ivory hover:text-white cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                      view_in_ar
                    </span>
                  </button>
                  <button
                    type="button"
                    aria-label="Section Grid"
                    onClick={() => setActiveTool('section')}
                    className="p-gutter-xs text-warm-ivory hover:text-white cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                      grid_view
                    </span>
                  </button>
                  <button
                    type="button"
                    aria-label="Orbit Mode"
                    onClick={() => setActiveTool('orbit')}
                    className="p-gutter-xs text-warm-ivory hover:text-white cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                      directions_walk
                    </span>
                  </button>
                  <button
                    type="button"
                    aria-label="Zoom Focus"
                    onClick={() => setActiveTool((t) => (t === 'zoom' ? 'select' : 'zoom'))}
                    className="p-gutter-xs text-warm-ivory hover:text-white cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                      fullscreen
                    </span>
                  </button>
                </div>
              </div>
            </section>

            {/* Right: Issue Details Inspector */}
            <section className="xl:col-span-3 bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col justify-between gap-gutter-sm">
              <div className="flex flex-col gap-gutter-sm">
                <div className="flex items-center justify-between border-b border-light-outline-variant pb-gutter-xs">
                  <h2 className="font-headline text-title-lg text-light-on-surface">Issue Details</h2>
                  <span
                    className={`px-gutter-xs py-gutter-xs rounded-xs font-label text-label-sm uppercase ${sevBadge(
                      cur.sev
                    )}`}
                  >
                    {cur.sev}
                  </span>
                </div>

                <div>
                  <span className="font-mono text-mono-md text-light-on-surface block tabular-nums">
                    {cur.id}
                  </span>
                  <p className="font-body text-body-sm text-light-on-surface-variant text-pretty">
                    {cur.desc}
                  </p>
                </div>

                <div>
                  <span className="font-label text-label-sm uppercase text-light-outline block mb-1">
                    Affected Disciplines
                  </span>
                  <div className="flex items-center gap-gutter-xs font-mono text-mono-sm">
                    <span className="px-gutter-xs py-gutter-xs bg-navy-90 text-deep-navy rounded-xs">
                      {cur.d1}
                    </span>
                    <span>→</span>
                    <span className="px-gutter-xs py-gutter-xs bg-light-surface-container text-light-on-surface rounded-xs">
                      {cur.d2}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-gutter-xs border-t border-light-outline-variant pt-gutter-xs">
                  <div>
                    <span className="font-label text-label-sm uppercase text-light-outline block">
                      Location
                    </span>
                    <span className="font-body text-body-sm text-light-on-surface">{cur.loc}</span>
                  </div>
                  <div>
                    <span className="font-label text-label-sm uppercase text-light-outline block">
                      Components
                    </span>
                    <span className="font-mono text-mono-sm text-light-on-surface">{cur.comp}</span>
                  </div>
                </div>

                <div className="flex flex-col gap-gutter-xs">
                  <label
                    htmlFor="det-assignee"
                    className="font-label text-label-sm uppercase text-light-outline"
                  >
                    Assigned To
                  </label>
                  <select
                    id="det-assignee"
                    value={cur.assignee}
                    onChange={(e) => updateCur({ assignee: e.target.value })}
                    className="w-full px-gutter-sm py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-sm text-light-on-surface focus:outline-none focus:border-light-primary"
                  >
                    <option>David Kim, PE</option>
                    <option>Elena Vance, AIA</option>
                    <option>Priya Nair, EE</option>
                    <option>Sofia Laurent</option>
                  </select>
                </div>

                <div className="flex flex-col gap-gutter-xs">
                  <label
                    htmlFor="det-status"
                    className="font-label text-label-sm uppercase text-light-outline"
                  >
                    Status
                  </label>
                  <select
                    id="det-status"
                    value={cur.status}
                    onChange={(e) =>
                      updateCur({ status: e.target.value as StudioClashItem['status'] })
                    }
                    className="w-full px-gutter-sm py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-sm text-light-on-surface focus:outline-none focus:border-light-primary"
                  >
                    <option value="Open">Open</option>
                    <option value="In Review">In Review</option>
                    <option value="Resolved">Resolved</option>
                  </select>
                </div>

                <div className="flex flex-col gap-gutter-xs">
                  <label
                    htmlFor="det-notes"
                    className="font-label text-label-sm uppercase text-light-outline"
                  >
                    Resolution Notes
                  </label>
                  <input
                    id="det-notes"
                    type="text"
                    value={cur.notes}
                    onChange={(e) => updateCur({ notes: e.target.value })}
                    placeholder="Add resolution notes..."
                    className="w-full px-gutter-sm py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-sm text-light-on-surface focus:outline-none focus:border-light-primary"
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={() =>
                  updateCur({ status: cur.status === 'Resolved' ? 'Open' : 'Resolved' })
                }
                className="w-full inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-sm bg-light-secondary text-light-on-secondary hover:bg-bronze-80 rounded-xs font-label text-label-md uppercase cursor-pointer"
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  check
                </span>
                <span>{cur.status === 'Resolved' ? 'Reopen Issue' : 'Mark as Resolved'}</span>
              </button>
            </section>
          </div>

          {/* Bottom 3-Column Analytics & Clash Table Row */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-gutter-md items-stretch">
            {/* Left: Clash Statistics Donut */}
            <section className="xl:col-span-3 bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col justify-between gap-gutter-sm">
              <h2 className="font-headline text-title-md text-light-on-surface">Clash Statistics</h2>
              <div className="flex items-center justify-between gap-gutter-md">
                <svg
                  viewBox="0 0 100 100"
                  className="w-28 h-28 shrink-0"
                  role="img"
                  aria-label="24 Total Clashes Donut Chart"
                >
                  <circle cx="50" cy="50" r="36" fill="none" stroke="#EAE4D8" strokeWidth="14" />
                  <circle
                    cx="50"
                    cy="50"
                    r="36"
                    fill="none"
                    stroke="#BA1A1A"
                    strokeWidth="14"
                    strokeDasharray="75 226"
                    strokeDashoffset="0"
                    transform="rotate(-90 50 50)"
                  />
                  <circle
                    cx="50"
                    cy="50"
                    r="36"
                    fill="none"
                    stroke="#B18B60"
                    strokeWidth="14"
                    strokeDasharray="94 226"
                    strokeDashoffset="-75"
                    transform="rotate(-90 50 50)"
                  />
                  <circle
                    cx="50"
                    cy="50"
                    r="36"
                    fill="none"
                    stroke="#172A35"
                    strokeWidth="14"
                    strokeDasharray="57 226"
                    strokeDashoffset="-169"
                    transform="rotate(-90 50 50)"
                  />
                  <text x="50" y="48" textAnchor="middle" className="fill-deep-navy font-mono text-[14px]">
                    24
                  </text>
                  <text x="50" y="61" textAnchor="middle" className="fill-light-outline font-body text-[8px]">
                    Total
                  </text>
                </svg>
                <div className="flex flex-col gap-gutter-xs flex-1 font-body text-body-sm">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-gutter-xs">
                      <span className="w-2.5 h-2.5 bg-error rounded-xs inline-block" />
                      Critical
                    </span>
                    <span className="font-mono text-mono-sm tabular-nums">8</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-gutter-xs">
                      <span className="w-2.5 h-2.5 bg-light-secondary rounded-xs inline-block" />
                      Major
                    </span>
                    <span className="font-mono text-mono-sm tabular-nums">10</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-gutter-xs">
                      <span className="w-2.5 h-2.5 bg-light-primary rounded-xs inline-block" />
                      Minor
                    </span>
                    <span className="font-mono text-mono-sm tabular-nums">6</span>
                  </div>
                </div>
              </div>
            </section>

            {/* Center: Clash Table */}
            <section className="xl:col-span-6 bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm">
              <div className="flex items-center justify-between">
                <h2 className="font-headline text-title-md text-light-on-surface">Clash Table</h2>
                <span className="font-mono text-mono-sm text-light-outline tabular-nums">
                  {Math.min(4, clashes.length)} SHOWN
                </span>
              </div>
              <div className="w-full overflow-x-auto">
                <table className="w-full min-w-[600px] text-left border-collapse">
                  <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                    <tr>
                      <th scope="col" className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase text-light-on-surface-variant">ID</th>
                      <th scope="col" className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase text-light-on-surface-variant">Description</th>
                      <th scope="col" className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase text-light-on-surface-variant">Category</th>
                      <th scope="col" className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase text-light-on-surface-variant">Location</th>
                      <th scope="col" className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase text-light-on-surface-variant">Severity</th>
                      <th scope="col" className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase text-light-on-surface-variant">Status</th>
                      <th scope="col" className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase text-light-on-surface-variant text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-light-outline-variant font-body text-body-sm">
                    {clashes.slice(0, 4).map((x) => {
                      const active = x.id === cur.id;
                      return (
                        <tr
                          key={x.id}
                          className={active ? 'bg-ivory-95' : 'hover:bg-light-surface-container-low'}
                        >
                          <td className="px-gutter-sm py-gutter-xs font-mono text-mono-sm tabular-nums">
                            {x.id}
                          </td>
                          <td className="px-gutter-sm py-gutter-xs">{x.title}</td>
                          <td className="px-gutter-sm py-gutter-xs text-light-outline">
                            {x.d1} / {x.d2}
                          </td>
                          <td className="px-gutter-sm py-gutter-xs font-mono text-mono-sm text-light-outline tabular-nums">
                            {x.shortLoc}
                          </td>
                          <td className="px-gutter-sm py-gutter-xs">
                            <span
                              className={`px-gutter-xs rounded-xs font-label text-label-sm uppercase ${sevBadge(
                                x.sev
                              )}`}
                            >
                              {x.sev}
                            </span>
                          </td>
                          <td className="px-gutter-sm py-gutter-xs font-mono text-mono-sm">
                            {x.status}
                          </td>
                          <td className="px-gutter-sm py-gutter-xs text-right">
                            <button
                              type="button"
                              onClick={() => setSelectedId(x.id)}
                              className="px-gutter-xs py-gutter-xs border border-light-outline-variant rounded-xs font-label text-label-sm uppercase hover:border-light-secondary cursor-pointer"
                            >
                              View
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Right: Quick Actions */}
            <section className="xl:col-span-3 bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm">
              <h2 className="font-headline text-title-md text-light-on-surface">Quick Actions</h2>
              <div className="flex flex-col gap-gutter-xs">
                <button
                  type="button"
                  onClick={() => setIsolated((v) => !v)}
                  className="w-full text-left px-gutter-sm py-gutter-xs bg-light-surface-container-low border border-light-outline-variant hover:border-light-secondary rounded-xs inline-flex items-center gap-gutter-sm font-body text-body-sm text-light-on-surface cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[16px] text-light-primary" aria-hidden="true">
                    visibility_off
                  </span>
                  <span>{isolated ? 'Show Full Model' : 'Isolate Selected Clash'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTool('zoom')}
                  className="w-full text-left px-gutter-sm py-gutter-xs bg-light-surface-container-low border border-light-outline-variant hover:border-light-secondary rounded-xs inline-flex items-center gap-gutter-sm font-body text-body-sm text-light-on-surface cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[16px] text-light-primary" aria-hidden="true">
                    center_focus_strong
                  </span>
                  <span>Focus on Issue</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('clash-center')}
                  className="w-full text-left px-gutter-sm py-gutter-xs bg-light-surface-container-low border border-light-outline-variant hover:border-light-secondary rounded-xs inline-flex items-center gap-gutter-sm font-body text-body-sm text-light-on-surface cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[16px] text-light-primary" aria-hidden="true">
                    layers
                  </span>
                  <span>Open Multi-Storey Center</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="w-full text-left px-gutter-sm py-gutter-xs bg-light-surface-container-low border border-light-outline-variant hover:border-light-secondary rounded-xs inline-flex items-center gap-gutter-sm font-body text-body-sm text-light-on-surface cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[16px] text-light-primary" aria-hidden="true">
                    download
                  </span>
                  <span>Export Report</span>
                </button>
              </div>
            </section>
          </div>
        </main>
      </div>
    </div>
  );
}

// [src/screens/ClashDetectionCenterScreen.tsx]
export function ClashDetectionCenterScreen({
  onNavigate,
}: {
  onNavigate: (id: ScreenId) => void;
}) {
  const [clashes, setClashes] = useState<CenterClashItem[]>(INITIAL_CENTER_CLASHES);
  const [selectedId, setSelectedId] = useState('CL-104');
  const [search, setSearch] = useState('');
  const [pairFilter, setPairFilter] = useState('All');
  const [typeFilter, setTypeFilter] = useState('All');
  const [isolated, setIsolated] = useState(false);
  const [focused, setFocused] = useState(false);
  const [reportReady, setReportReady] = useState(false);

  const q = search.trim().toLowerCase();
  const filtered = clashes.filter((c) => {
    const mp = pairFilter === 'All' || c.pair === pairFilter;
    const mt = typeFilter === 'All' || c.type === typeFilter;
    const mq =
      !q ||
      c.id.toLowerCase().includes(q) ||
      c.title.toLowerCase().includes(q) ||
      c.pair.toLowerCase().includes(q);
    return mp && mt && mq;
  });

  const cur = clashes.find((c) => c.id === selectedId) || clashes[0];
  const openCount = clashes.filter((c) => c.status === 'Open').length;
  const reviewedCount = clashes.filter((c) => c.status === 'Reviewed').length;
  const resolvedCount = clashes.filter((c) => c.status === 'Resolved').length;

  function sevClass(s: CenterClashItem['sev']) {
    if (s === 'Critical') return 'bg-error text-on-error';
    if (s === 'Major') return 'bg-warning text-on-warning';
    return 'bg-light-surface-container text-light-on-surface border border-light-outline-variant';
  }

  function updateCur(patch: Partial<CenterClashItem>) {
    setClashes((prev) => prev.map((c) => (c.id === cur.id ? { ...c, ...patch } : c)));
  }

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top BIM Coordination Header */}
      <header className="bg-light-primary text-light-on-primary border-b border-navy-20 px-gutter-md py-gutter-sm flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex items-center gap-gutter-md">
          <BrandLogo onNavigate={onNavigate} variant="dark" />
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <span className="font-headline text-title-md text-white">
              Clash Detection Center
            </span>
            <span className="font-mono text-mono-sm text-bronze-80 tabular-nums">
              SONORAN RIDGE · REV 04.2 · MULTI-STOREY BIM
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-sm">
          <button
            type="button"
            onClick={() => onNavigate('clash-studio')}
            className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs bg-navy-20 border border-navy-20 text-warm-ivory hover:text-white rounded-xs font-label text-label-sm uppercase whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
              view_in_ar
            </span>
            <span>3D Workspace</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('engineering')}
            className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs bg-navy-20 border border-navy-20 text-warm-ivory hover:text-white rounded-xs font-label text-label-sm uppercase whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
              engineering
            </span>
            <span>Engineering</span>
          </button>
          <button
            type="button"
            onClick={() => setReportReady(true)}
            className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs bg-light-secondary text-light-on-secondary hover:bg-bronze-80 rounded-xs font-label text-label-sm uppercase whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
              description
            </span>
            <span>{reportReady ? 'Report Ready' : 'Generate Report'}</span>
          </button>
          <WorkspaceSwitcher currentScreen="clash-center" onNavigate={onNavigate} variant="dark" />
        </div>
      </header>

      {/* Engineering Coordination Notice */}
      <div className="bg-ivory-95 border-b border-light-outline-variant px-gutter-md py-gutter-xs flex flex-wrap items-center justify-between gap-gutter-sm">
        <div className="flex items-center gap-gutter-sm">
          <span className="material-symbols-outlined text-[16px] text-bronze-40" aria-hidden="true">
            info
          </span>
          <p className="font-body text-body-sm text-light-on-surface text-pretty">
            Geometric &amp; clearance coordination engine — identifies hard clashes and clearance conflicts across disciplines; does not replace licensed structural or code sign-off.
          </p>
        </div>
        <span className="font-mono text-mono-sm text-bronze-40 tabular-nums">
          HARD TOLERANCE: 0 MM · CLEARANCE: 50 MM
        </span>
      </div>

      {/* Main 3-Pane Navisworks/Solibri-Inspired Coordination Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 border-b border-light-outline-variant bg-light-surface">
        {/* Left Sidebar: Clash Issue List, Categories & Filters */}
        <aside className="lg:col-span-3 bg-light-surface-container-lowest border-b lg:border-b-0 lg:border-r border-light-outline-variant flex flex-col">
          <div className="p-gutter-md border-b border-light-outline-variant flex flex-col gap-gutter-sm">
            <div className="flex items-center justify-between">
              <span className="font-label text-label-md uppercase text-light-on-surface">
                Clash Issues
              </span>
              <span className="px-gutter-xs bg-error text-on-error rounded-xs font-mono text-mono-sm tabular-nums">
                {openCount} ACTIVE
              </span>
            </div>

            <div className="relative">
              <span
                className="material-symbols-outlined text-[16px] text-light-outline absolute left-2.5 top-2.5"
                aria-hidden="true"
              >
                search
              </span>
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search ID, beam, duct, pipe..."
                className="w-full pl-8 pr-gutter-sm py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-sm focus:outline-none focus:border-light-primary"
              />
            </div>

            <div className="grid grid-cols-1 gap-gutter-xs">
              <select
                aria-label="Filter by discipline pair"
                value={pairFilter}
                onChange={(e) => setPairFilter(e.target.value)}
                className="w-full px-gutter-xs py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-sm focus:outline-none"
              >
                <option value="All">All Discipline Pairs</option>
                <option value="Structure vs MEP">Structure vs MEP</option>
                <option value="Architecture vs Structure">Architecture vs Structure</option>
                <option value="Plumbing vs Structure">Plumbing vs Structure</option>
                <option value="HVAC vs Electrical">HVAC vs Electrical</option>
              </select>
              <select
                aria-label="Filter by clash type"
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                className="w-full px-gutter-xs py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-sm focus:outline-none"
              >
                <option value="All">All Categories (Hard + Clearance)</option>
                <option value="Hard Clash">Hard Clash</option>
                <option value="Clearance Issue">Clearance Issue</option>
              </select>
            </div>
          </div>

          <div className="flex flex-col divide-y divide-light-outline-variant">
            {filtered.map((c) => {
              const act = c.id === cur.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setSelectedId(c.id)}
                  className={`w-full text-left p-gutter-sm flex flex-col gap-gutter-xs transition-colors cursor-pointer ${
                    act
                      ? 'bg-ivory-95 ring-1 ring-inset ring-light-secondary'
                      : 'hover:bg-light-surface-container-low'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-mono-sm text-bronze-40 tabular-nums">
                      {c.id} · {c.type}
                    </span>
                    <span
                      className={`px-gutter-xs rounded-xs font-label text-label-sm uppercase ${sevClass(
                        c.sev
                      )}`}
                    >
                      {c.sev}
                    </span>
                  </div>
                  <span className="font-body text-body-sm text-light-on-surface">{c.title}</span>
                  <div className="flex justify-between font-mono text-mono-sm text-light-outline">
                    <span>{c.pair}</span>
                    <span>{c.status}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Center: Large Interactive 3D Multi-Storey BIM Viewport */}
        <section className="lg:col-span-6 bg-navy-10 flex flex-col justify-between min-h-[480px]">
          <div className="px-gutter-md py-gutter-sm bg-light-primary border-b border-navy-20 flex flex-wrap items-center justify-between gap-gutter-sm">
            <div className="flex items-center gap-gutter-sm">
              <span className="font-mono text-mono-sm text-bronze-80 uppercase">
                3D BIM COORDINATION VIEWPORT
              </span>
              <span className="px-gutter-xs bg-error text-on-error rounded-xs font-mono text-mono-sm tabular-nums">
                {cur.id}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-gutter-xs">
              <button
                type="button"
                onClick={() => setIsolated((v) => !v)}
                className={`px-gutter-sm py-gutter-xs border rounded-xs font-label text-label-sm uppercase cursor-pointer ${
                  isolated
                    ? 'bg-light-secondary text-light-on-secondary border-light-secondary'
                    : 'bg-navy-20 border-muted-bronze text-warm-ivory hover:text-white'
                }`}
              >
                {isolated ? 'Show All Layers' : 'Isolate Components'}
              </button>
              <button
                type="button"
                onClick={() => setFocused((v) => !v)}
                className="px-gutter-sm py-gutter-xs bg-light-secondary text-light-on-secondary rounded-xs font-label text-label-sm uppercase cursor-pointer"
              >
                {focused ? 'Reset Camera' : 'Focus on Clash'}
              </button>
            </div>
          </div>

          <div className="relative flex-1 flex items-center justify-center p-gutter-md">
            <div className="relative w-full border border-navy-20 rounded-xs overflow-hidden bg-deep-navy">
              <SafeImage
                src={IMAGES.clashMultistoreyBim}
                alt="Multi-storey BIM model showing structural steel beams, HVAC ducts, electrical conduits, plumbing pipes, and red clash intersections"
                className={`w-full h-96 object-cover block transition-transform duration-200 ${
                  focused ? 'scale-110' : 'scale-100'
                } ${isolated ? 'contrast-125 brightness-90' : ''}`}
                fallbackLabel="MULTI-STOREY BIM VIEWPORT"
              />

              {/* Interactive Clash Pins aligned to red intersection boxes */}
              {clashes.map((c) => {
                const isSelected = c.id === cur.id;
                const isCriticalOrActive = c.sev === 'Critical' && c.status !== 'Resolved';
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setSelectedId(c.id)}
                    style={{ top: c.pinTop, left: c.pinLeft }}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 px-gutter-xs py-gutter-xs border rounded-xs font-mono text-mono-sm tabular-nums cursor-pointer transition-transform ${
                      isSelected ? 'scale-110 ring-2 ring-bronze-80 z-20' : 'z-10'
                    } ${
                      isCriticalOrActive
                        ? 'bg-error text-on-error border-white'
                        : 'bg-light-primary text-white border-muted-bronze'
                    }`}
                  >
                    {c.id}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="px-gutter-md py-gutter-xs bg-light-primary border-t border-navy-20 flex flex-wrap items-center justify-between gap-gutter-sm">
            <span className="font-mono text-mono-sm text-bronze-80 tabular-nums">
              {cur.loc.toUpperCase()}
            </span>
            <div className="flex flex-wrap items-center gap-gutter-md font-mono text-mono-sm text-warm-ivory">
              <span className="inline-flex items-center gap-gutter-xs">
                <span className="w-2.5 h-2.5 bg-error inline-block rounded-xs" />
                Detected Conflict
              </span>
              <span>Steel Beams</span>
              <span>HVAC Ducts</span>
              <span>Electrical</span>
              <span>Plumbing</span>
            </div>
          </div>
        </section>

        {/* Right Sidebar: Selected Clash Inspector & Resolution Actions */}
        <aside className="lg:col-span-3 bg-light-surface-container-lowest border-t lg:border-t-0 lg:border-l border-light-outline-variant p-gutter-md flex flex-col justify-between gap-gutter-md">
          <div className="flex flex-col gap-gutter-sm">
            <div className="flex items-start justify-between gap-gutter-sm border-b border-light-outline-variant pb-gutter-sm">
              <div>
                <span className="font-mono text-mono-sm text-bronze-40 block tabular-nums">
                  {cur.id} · {cur.type.toUpperCase()}
                </span>
                <h1 className="font-headline text-headline-sm text-light-on-surface text-balance">
                  {cur.title}
                </h1>
              </div>
              <span
                className={`px-gutter-xs py-gutter-xs rounded-xs font-label text-label-sm uppercase shrink-0 ${sevClass(
                  cur.sev
                )}`}
              >
                {cur.sev}
              </span>
            </div>

            <p className="font-body text-body-sm text-light-on-surface-variant text-pretty">
              {cur.desc}
            </p>

            {/* Affected Components */}
            <div className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm uppercase text-light-outline">
                Affected Components
              </span>
              <div className="flex flex-col gap-gutter-xs font-mono text-mono-sm">
                {cur.comps.map((cp) => (
                  <div
                    key={cp}
                    className="px-gutter-sm py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs"
                  >
                    {cp}
                  </div>
                ))}
              </div>
            </div>

            {/* Location, Discipline Pair, Status */}
            <div className="grid grid-cols-2 gap-gutter-xs py-gutter-xs border-y border-light-outline-variant font-body text-body-sm">
              <div>
                <span className="font-label text-label-sm uppercase text-light-outline block">
                  Discipline Pair
                </span>
                <span className="text-light-on-surface">{cur.pair}</span>
              </div>
              <div>
                <span className="font-label text-label-sm uppercase text-light-outline block">
                  3D Location
                </span>
                <span className="font-mono text-mono-sm tabular-nums">{cur.loc}</span>
              </div>
              <div>
                <span className="font-label text-label-sm uppercase text-light-outline block">
                  Resolution Status
                </span>
                <span
                  className={`font-mono text-mono-sm ${
                    cur.status === 'Resolved' ? 'text-success' : 'text-error'
                  }`}
                >
                  {cur.status}
                </span>
              </div>
              <div>
                <label
                  htmlFor="assign-select"
                  className="font-label text-label-sm uppercase text-light-outline block"
                >
                  Assign Issue
                </label>
                <select
                  id="assign-select"
                  value={cur.assignee}
                  onChange={(e) => updateCur({ assignee: e.target.value })}
                  className="w-full px-gutter-xs py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-sm focus:outline-none"
                >
                  <option>David Kim, PE</option>
                  <option>Elena Vance, AIA</option>
                  <option>Priya Nair, EE</option>
                  <option>Sofia Laurent</option>
                </select>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-gutter-xs">
            <button
              type="button"
              onClick={() =>
                updateCur({ status: cur.status === 'Resolved' ? 'Open' : 'Resolved' })
              }
              className="w-full inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-sm bg-light-primary text-light-on-primary hover:bg-navy-20 rounded-xs font-label text-label-md uppercase cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                check_circle
              </span>
              <span>{cur.status === 'Resolved' ? 'Reopen Issue' : 'Resolve Issue'}</span>
            </button>
            <button
              type="button"
              onClick={() => updateCur({ status: 'Reviewed' })}
              className="w-full inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-xs bg-light-surface-container-low border border-light-outline-variant hover:border-light-secondary rounded-xs font-label text-label-sm uppercase text-light-on-surface cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                rate_review
              </span>
              <span>Mark as Reviewed</span>
            </button>
          </div>
        </aside>
      </div>

      {/* Bottom: Coordination Statistics + Clash Summary Table */}
      <section className="p-gutter-md bg-light-surface grid grid-cols-1 xl:grid-cols-12 gap-gutter-md">
        <div className="xl:col-span-3 bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm">
          <h2 className="font-headline text-title-lg text-light-on-surface">
            Coordination Statistics
          </h2>
          <div className="grid grid-cols-2 gap-gutter-xs font-mono">
            <div className="p-gutter-sm bg-light-surface-container-low border border-light-outline-variant rounded-xs">
              <span className="font-label text-label-sm uppercase text-light-outline block">
                Hard Clashes
              </span>
              <span className="text-title-md text-error tabular-nums">
                {clashes.filter((c) => c.type === 'Hard Clash').length}
              </span>
            </div>
            <div className="p-gutter-sm bg-light-surface-container-low border border-light-outline-variant rounded-xs">
              <span className="font-label text-label-sm uppercase text-light-outline block">
                Clearance
              </span>
              <span className="text-title-md text-bronze-40 tabular-nums">
                {clashes.filter((c) => c.type === 'Clearance Issue').length}
              </span>
            </div>
            <div className="p-gutter-sm bg-light-surface-container-low border border-light-outline-variant rounded-xs">
              <span className="font-label text-label-sm uppercase text-light-outline block">
                Reviewed
              </span>
              <span className="text-title-md text-light-on-surface tabular-nums">
                {reviewedCount}
              </span>
            </div>
            <div className="p-gutter-sm bg-light-surface-container-low border border-light-outline-variant rounded-xs">
              <span className="font-label text-label-sm uppercase text-light-outline block">
                Resolved
              </span>
              <span className="text-title-md text-success tabular-nums">
                {resolvedCount}
              </span>
            </div>
          </div>
        </div>

        <div className="xl:col-span-9 bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm">
          <div className="flex items-center justify-between">
            <h2 className="font-headline text-title-lg text-light-on-surface">
              Clash Summary Table
            </h2>
            <span className="font-mono text-mono-sm text-light-outline tabular-nums">
              {filtered.length} ISSUES
            </span>
          </div>
          <div className="w-full overflow-x-auto">
            <table className="w-full min-w-[720px] text-left border-collapse font-body text-body-sm">
              <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                <tr>
                  <th scope="col" className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase">ID</th>
                  <th scope="col" className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase">Description</th>
                  <th scope="col" className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase">Discipline Pair</th>
                  <th scope="col" className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase">Category</th>
                  <th scope="col" className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase">Location</th>
                  <th scope="col" className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase">Severity</th>
                  <th scope="col" className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant">
                {filtered.map((c) => {
                  const act = c.id === cur.id;
                  return (
                    <tr
                      key={c.id}
                      onClick={() => setSelectedId(c.id)}
                      className={`cursor-pointer ${
                        act ? 'bg-ivory-95' : 'hover:bg-light-surface-container-low'
                      }`}
                    >
                      <td className="px-gutter-sm py-gutter-xs font-mono text-mono-sm tabular-nums">
                        {c.id}
                      </td>
                      <td className="px-gutter-sm py-gutter-xs">{c.title}</td>
                      <td className="px-gutter-sm py-gutter-xs text-light-outline">{c.pair}</td>
                      <td className="px-gutter-sm py-gutter-xs font-mono text-mono-sm">{c.type}</td>
                      <td className="px-gutter-sm py-gutter-xs font-mono text-mono-sm tabular-nums">
                        {c.loc}
                      </td>
                      <td className="px-gutter-sm py-gutter-xs">
                        <span
                          className={`px-gutter-xs rounded-xs font-label text-label-sm uppercase ${sevClass(
                            c.sev
                          )}`}
                        >
                          {c.sev}
                        </span>
                      </td>
                      <td className="px-gutter-sm py-gutter-xs font-mono text-mono-sm">
                        {c.status}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
}

// [src/screens/AIAssistantScreen.tsx]
interface ThreadPreset {
  id: string;
  title: string;
  meta: string;
  messages: AssistantMessage[];
}

const INITIAL_AI_THREADS: ThreadPreset[] = [
  {
    id: 'room-audit',
    title: 'Room & Window Audit',
    meta: 'ACTIVE · 4 REFS',
    messages: [
      {
        id: 'u1',
        role: 'user',
        text: 'Which rooms have no windows, and are there any missing component tags?',
      },
      {
        id: 'a1',
        role: 'assistant',
        text: 'Two interior zones on Level 01 currently have zero exterior window openings: Mechanical Chase 106 and Powder Room 107. Both rely on mechanical HVAC ventilation.',
        refs: ['A-101 · Level 01 Plan', 'RM-106 · Mech Chase', 'RM-107 · Powder Room'],
        uncertaintyNote:
          'Uncertainty note: Utility Room 108 shows an untagged clerestory opening in imported PDF sheet A-101. Verify window schedule metadata before issuing for permit.',
      },
    ],
  },
  {
    id: 'clashes',
    title: 'Unresolved Geometry Conflicts',
    meta: '2H AGO · CL-104, CL-105',
    messages: [
      {
        id: 'u-cl',
        role: 'user',
        text: 'Show unresolved geometry conflicts.',
      },
      {
        id: 'a-cl',
        role: 'assistant',
        text: 'There are 2 primary unresolved critical geometry intersections on Level 02: CL-104 (100 mm copper pipe PLM-204 intersects W18x50 girder STR-B12 at Grid B-2) and CL-105 (supply duct HVC-201 intersects column STR-C04 at Grid C-3).',
        refs: ['CL-104 · Grid B-2', 'CL-105 · Grid C-3'],
        uncertaintyNote:
          'Geometric coordination only — coordinate structural clearance with David Kim, PE.',
      },
    ],
  },
  {
    id: 'revs',
    title: 'REV 04.2 Change Summary',
    meta: 'YESTERDAY · 6 ELEMENTS',
    messages: [
      {
        id: 'u-rv',
        role: 'user',
        text: 'Summarize the latest design changes.',
      },
      {
        id: 'a-rv',
        role: 'assistant',
        text: 'Since REV 04.1, South Curtain Mullion depth increased to 150 mm (CR-048), kitchen partition W-112 was removed to form the open pavilion, and DALI-2 lighting driver hatch relocated to the utility soffit.',
        refs: ['CR-048', 'CR-049', 'REV 04.2'],
        uncertaintyNote:
          '2 change requests remain pending sign-off in Collaboration Center.',
      },
    ],
  },
  {
    id: 'qto',
    title: 'Curtain Wall Quantity Takeoff',
    meta: 'DEC 11 · SCHEDULE A',
    messages: [
      {
        id: 'u-qt',
        role: 'user',
        text: 'Estimate component quantities.',
      },
      {
        id: 'a-qt',
        role: 'assistant',
        text: 'Model quantity summary: 42 interior/exterior wall segments, 18 doors, 24 curtain/punched windows, 16 structural steel columns, and 112 linear meters of primary plumbing/HVAC mains.',
        refs: ['QTO-04.2 · Schedule'],
        uncertaintyNote:
          'Preliminary model count only — not a certified procurement bill of materials.',
      },
    ],
  },
];

const SUGGESTED_PROMPTS = [
  'How many rooms are in this building?',
  'What is the total floor area?',
  'Which rooms have no windows?',
  'Show unresolved geometry conflicts.',
  'Summarize the latest design changes.',
  'Estimate component quantities.',
];

export function AIAssistantScreen({
  onNavigate,
}: {
  onNavigate: (id: ScreenId) => void;
}) {
  const [threads, setThreads] = useState<ThreadPreset[]>(INITIAL_AI_THREADS);
  const [activeThreadId, setActiveThreadId] = useState<string>('room-audit');
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);

  const activeThread = threads.find((t) => t.id === activeThreadId) || threads[0];

  function resolveRefTarget(refLabel: string): ScreenId {
    if (refLabel.startsWith('CL-')) return 'clash-center';
    if (refLabel.startsWith('CR-') || refLabel.startsWith('REV')) return 'version-control';
    if (refLabel.startsWith('QTO')) return 'cost-estimation';
    if (refLabel.startsWith('RM-')) return 'marketplace';
    return 'engineering';
  }

  async function sendPrompt(promptText: string) {
    const q = promptText.trim();
    if (!q || loading) return;

    const userMsg: AssistantMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: q,
    };

    const currentHistory = activeThread.messages.map((m) => ({
      role: m.role,
      text: m.text,
    }));

    setThreads((prev) =>
      prev.map((t) =>
        t.id === activeThread.id ? { ...t, messages: [...t.messages, userMsg] } : t
      )
    );
    setLoading(true);

    try {
      const res = await fetch('/api/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: q, history: currentHistory }),
      });

      const payload = (await res.json()) as {
        answer?: string;
        refs?: string[];
        uncertaintyNote?: string;
        error?: string;
      };

      if (!res.ok) {
        throw new Error(payload.error || `Request failed (${res.status})`);
      }

      const aiMsg: AssistantMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        text: payload.answer || 'No answer returned.',
        refs: payload.refs || ['REV 04.2 · Model Index'],
        uncertaintyNote: payload.uncertaintyNote,
      };

      setThreads((prev) =>
        prev.map((t) =>
          t.id === activeThread.id ? { ...t, messages: [...t.messages, aiMsg] } : t
        )
      );
    } catch (err) {
      const errMsg: AssistantMessage = {
        id: `e-${Date.now()}`,
        role: 'assistant',
        isError: true,
        text:
          err instanceof Error
            ? err.message
            : 'Unable to reach AI Building Assistant service.',
        refs: ['API · /api/assistant'],
        uncertaintyNote:
          'Verify GEMINI_API_KEY in Settings > Secrets to enable live Gemini model queries.',
      };
      setThreads((prev) =>
        prev.map((t) =>
          t.id === activeThread.id ? { ...t, messages: [...t.messages, errMsg] } : t
        )
      );
    } finally {
      setLoading(false);
    }
  }

  function handleNewConversation() {
    const newId = `chat-${Date.now()}`;
    const newThread: ThreadPreset = {
      id: newId,
      title: 'New Model Query',
      meta: 'JUST NOW · REV 04.2',
      messages: [],
    };
    setThreads((prev) => [newThread, ...prev]);
    setActiveThreadId(newId);
  }

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top Workspace Header */}
      <header className="bg-light-primary text-light-on-primary border-b border-navy-20 px-gutter-md py-gutter-sm flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex items-center gap-gutter-md">
          <BrandLogo onNavigate={onNavigate} variant="dark" />
          <div className="flex items-center gap-gutter-sm">
            <span className="font-body text-title-sm text-white">AI Building Assistant</span>
            <span className="hidden sm:inline font-mono text-mono-sm text-bronze-80 tabular-nums">
              SONORAN RIDGE RESIDENCE · REV 04.2
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-sm">
          <button
            type="button"
            onClick={() => onNavigate('clash-studio')}
            className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs bg-navy-20 border border-navy-20 text-warm-ivory hover:text-white rounded-xs font-label text-label-sm uppercase whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
              view_in_ar
            </span>
            <span>3D Workspace</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('clash-center')}
            className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs bg-navy-20 border border-navy-20 text-warm-ivory hover:text-white rounded-xs font-label text-label-sm uppercase whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
              warning
            </span>
            <span>Clash Detection</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('collaboration')}
            className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs bg-light-secondary text-light-on-secondary rounded-xs font-label text-label-sm uppercase whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
              forum
            </span>
            <span>Collaboration</span>
          </button>
          <WorkspaceSwitcher currentScreen="ai-assistant" onNavigate={onNavigate} variant="dark" />
        </div>
      </header>

      {/* Main 3-Pane Assistant Layout */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 bg-light-surface">
        {/* Left Panel: Conversation History & Capabilities */}
        <aside className="lg:col-span-3 bg-light-surface-container-lowest border-b lg:border-b-0 lg:border-r border-light-outline-variant flex flex-col justify-between">
          <div className="p-gutter-md flex flex-col gap-gutter-md">
            <button
              type="button"
              onClick={handleNewConversation}
              className="w-full inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-sm bg-light-primary text-light-on-primary hover:bg-navy-20 rounded-xs font-label text-label-md uppercase transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                add
              </span>
              <span>New Conversation</span>
            </button>

            <div className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm uppercase text-light-outline">
                Conversation History
              </span>
              <div className="flex flex-col gap-gutter-xs">
                {threads.map((t) => {
                  const active = t.id === activeThread.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setActiveThreadId(t.id)}
                      className={`w-full text-left p-gutter-sm rounded-xs border flex flex-col gap-gutter-xs cursor-pointer transition-colors ${
                        active
                          ? 'bg-ivory-95 border-light-secondary'
                          : 'bg-light-surface-container-low border-light-outline-variant hover:bg-light-surface-container'
                      }`}
                    >
                      <span className="font-body text-body-sm text-light-on-surface">
                        {t.title}
                      </span>
                      <span
                        className={`font-mono text-mono-sm tabular-nums ${
                          active ? 'text-bronze-40' : 'text-light-outline'
                        }`}
                      >
                        {t.meta}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Assistant Capabilities */}
          <div className="p-gutter-md border-t border-light-outline-variant flex flex-col gap-gutter-xs bg-light-surface-container-low">
            <span className="font-label text-label-sm uppercase text-bronze-40">
              Assistant Capabilities
            </span>
            <ul className="flex flex-col gap-gutter-xs font-body text-body-sm text-light-on-surface-variant">
              {[
                'Project questions & answers',
                'Design recommendations',
                'Missing information audit',
                'Drawing interpretation',
                'Change & issue explanations',
                'Component quantity summaries',
              ].map((cap) => (
                <li key={cap} className="flex items-center gap-gutter-xs">
                  <span
                    className="material-symbols-outlined text-[14px] text-bronze-40"
                    aria-hidden="true"
                  >
                    check
                  </span>
                  {cap}
                </li>
              ))}
            </ul>
          </div>
        </aside>

        {/* Center Panel: Main Chat Interface */}
        <main className="lg:col-span-6 p-gutter-md flex flex-col justify-between gap-gutter-md bg-light-surface">
          <div className="flex flex-col gap-gutter-md">
            <div className="border-b border-light-outline-variant pb-gutter-md flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm uppercase text-bronze-40">
                LIVE MODEL CONTEXT · MCP CONNECTED
              </span>
              <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface text-balance">
                Your Building. One Intelligent Assistant.
              </h1>
              <p className="font-body text-body-sm text-light-outline text-pretty">
                Advisory model analysis only — AI recommendations and quantity estimates are not certified engineering calculations or building-code approvals.
              </p>
            </div>

            {/* Suggested Questions */}
            <div className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm uppercase text-light-outline">
                Suggested Questions
              </span>
              <div className="flex flex-wrap gap-gutter-xs">
                {SUGGESTED_PROMPTS.map((p) => (
                  <button
                    key={p}
                    type="button"
                    disabled={loading}
                    onClick={() => sendPrompt(p)}
                    className="px-gutter-sm py-gutter-xs bg-light-surface-container-lowest border border-light-outline-variant hover:border-light-secondary rounded-xs font-body text-body-sm text-light-on-surface cursor-pointer disabled:opacity-50"
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>

            {/* Conversation Feed */}
            <div className="flex flex-col gap-gutter-md">
              {activeThread.messages.length === 0 && (
                <div className="p-gutter-md bg-light-surface-container-lowest border border-light-outline-variant rounded-xs font-body text-body-sm text-light-outline">
                  Select a suggested question above or ask about rooms, dimensions, clashes, or cost estimates for Sonoran Ridge Residence REV 04.2.
                </div>
              )}

              {activeThread.messages.map((m) =>
                m.role === 'user' ? (
                  <div key={m.id} className="flex justify-end">
                    <div className="max-w-lg px-gutter-md py-gutter-sm bg-light-primary text-light-on-primary rounded-xs font-body text-body-sm text-pretty">
                      {m.text}
                    </div>
                  </div>
                ) : (
                  <div
                    key={m.id}
                    className={`bg-light-surface-container-lowest border rounded-xs p-gutter-md flex flex-col gap-gutter-sm ${
                      m.isError ? 'border-error' : 'border-light-outline-variant'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className={`font-label text-label-sm uppercase ${
                          m.isError ? 'text-error' : 'text-bronze-40'
                        }`}
                      >
                        {m.isError
                          ? 'BUILDOS ASSISTANT · CONNECTION NOTICE'
                          : 'BUILDOS ASSISTANT · MODEL QUERY'}
                      </span>
                      <span className="font-mono text-mono-sm text-light-outline tabular-nums">
                        REV 04.2
                      </span>
                    </div>
                    <p className="font-body text-body-sm text-light-on-surface text-pretty">
                      {m.text}
                    </p>

                    {m.refs && m.refs.length > 0 && (
                      <div className="flex flex-wrap items-center gap-gutter-xs">
                        <span className="font-label text-label-sm uppercase text-light-outline">
                          Refs:
                        </span>
                        {m.refs.map((r) => (
                          <button
                            key={r}
                            type="button"
                            onClick={() => onNavigate(resolveRefTarget(r))}
                            className="px-gutter-xs py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-mono text-mono-sm text-light-primary hover:border-light-secondary cursor-pointer"
                          >
                            {r}
                          </button>
                        ))}
                      </div>
                    )}

                    {m.uncertaintyNote && (
                      <div className="p-gutter-sm bg-ivory-95 border border-muted-bronze rounded-xs flex items-start gap-gutter-sm">
                        <span
                          className="material-symbols-outlined text-[16px] text-bronze-40 shrink-0 mt-0.5"
                          aria-hidden="true"
                        >
                          help_outline
                        </span>
                        <p className="font-body text-body-sm text-light-on-surface text-pretty">
                          {m.uncertaintyNote}
                        </p>
                      </div>
                    )}
                  </div>
                )
              )}

              {loading && (
                <div className="p-gutter-sm bg-light-surface-container-lowest border border-light-outline-variant rounded-xs flex items-center gap-gutter-sm">
                  <span
                    className="material-symbols-outlined text-[16px] text-bronze-40"
                    aria-hidden="true"
                  >
                    hourglass_top
                  </span>
                  <span className="font-mono text-mono-sm text-light-outline">
                    QUERYING CANONICAL MODEL REV 04.2...
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Chat Input Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const val = input;
              setInput('');
              sendPrompt(val);
            }}
            className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-xs flex items-center gap-gutter-xs"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about rooms, areas, clashes, or quantities..."
              className="flex-1 border-0 bg-transparent px-gutter-sm py-gutter-xs font-body text-body-sm text-light-on-surface focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs bg-light-primary text-light-on-primary hover:bg-navy-20 rounded-xs font-label text-label-sm uppercase whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                arrow_upward
              </span>
              <span>Ask Assistant</span>
            </button>
          </form>
        </main>

        {/* Right Panel: Contextual Building Information + Compact 3D Preview */}
        <aside className="lg:col-span-3 bg-light-surface-container-lowest border-t lg:border-t-0 lg:border-l border-light-outline-variant p-gutter-md flex flex-col gap-gutter-md">
          <div className="flex items-center justify-between border-b border-light-outline-variant pb-gutter-xs">
            <span className="font-label text-label-md uppercase text-light-on-surface">
              Building Context
            </span>
            <span className="font-mono text-mono-sm text-success">SYNCED</span>
          </div>

          <div className="border border-light-outline-variant rounded-xs overflow-hidden bg-deep-navy">
            <SafeImage
              src={IMAGES.bim3dCutaway}
              alt="Compact 3D Preview — Sonoran Ridge Residence"
              className="w-full h-40 object-cover block"
              fallbackLabel="SONORAN RIDGE · 3D"
            />
            <div className="px-gutter-sm py-gutter-xs bg-light-primary flex items-center justify-between">
              <span className="font-mono text-mono-sm text-warm-ivory tabular-nums">
                SONORAN RIDGE · 3D
              </span>
              <button
                type="button"
                onClick={() => onNavigate('clash-studio')}
                className="font-label text-label-sm uppercase text-bronze-80 hover:text-white cursor-pointer"
              >
                Open 3D
              </button>
            </div>
          </div>

          {/* Model Metrics */}
          <div className="grid grid-cols-2 gap-gutter-xs">
            <div className="p-gutter-sm bg-light-surface-container-low border border-light-outline-variant rounded-xs">
              <span className="font-label text-label-sm uppercase text-light-outline block">
                Rooms
              </span>
              <span className="font-mono text-mono-md text-light-on-surface tabular-nums">
                14 Zones
              </span>
            </div>
            <div className="p-gutter-sm bg-light-surface-container-low border border-light-outline-variant rounded-xs">
              <span className="font-label text-label-sm uppercase text-light-outline block">
                Floor Area
              </span>
              <span className="font-mono text-mono-md text-light-on-surface tabular-nums">
                4,820 sq ft
              </span>
            </div>
            <div className="p-gutter-sm bg-light-surface-container-low border border-light-outline-variant rounded-xs">
              <span className="font-label text-label-sm uppercase text-light-outline block">
                Storeys
              </span>
              <span className="font-mono text-mono-md text-light-on-surface tabular-nums">
                2 Levels
              </span>
            </div>
            <div className="p-gutter-sm bg-light-surface-container-low border border-light-outline-variant rounded-xs">
              <span className="font-label text-label-sm uppercase text-light-outline block">
                Clashes
              </span>
              <span className="font-mono text-mono-md text-error tabular-nums">
                2 Critical
              </span>
            </div>
          </div>

          {/* Referenced Components */}
          <div className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm uppercase text-light-outline">
              Referenced Elements
            </span>
            <div className="flex flex-col gap-gutter-xs font-mono text-mono-sm">
              <button
                type="button"
                onClick={() => onNavigate('engineering')}
                className="text-left p-gutter-xs bg-light-surface-container-low border border-light-outline-variant hover:border-light-secondary rounded-xs text-light-on-surface cursor-pointer"
              >
                W-104 · South Perimeter Wall
              </button>
              <button
                type="button"
                onClick={() => onNavigate('clash-center')}
                className="text-left p-gutter-xs bg-light-surface-container-low border border-light-outline-variant hover:border-light-secondary rounded-xs text-light-on-surface cursor-pointer"
              >
                STR-B12 · W18x50 Girder
              </button>
              <button
                type="button"
                onClick={() => onNavigate('clash-center')}
                className="text-left p-gutter-xs bg-light-surface-container-low border border-light-outline-variant hover:border-light-secondary rounded-xs text-light-on-surface cursor-pointer"
              >
                PLM-204 · 100 mm Copper Main
              </button>
            </div>
          </div>

          {/* Missing Info Alert */}
          <div className="p-gutter-sm bg-light-surface-container-low border border-light-outline-variant rounded-xs flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm uppercase text-bronze-40">
              Missing Metadata
            </span>
            <p className="font-body text-body-sm text-light-on-surface-variant text-pretty">
              2 elements in South Curtain Wall lack fire-stopping and U-value attributes.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}

// [src/screens/CollaborationCenterScreen.tsx]
interface CollaborationCenterScreenProps {
  onNavigate: (id: ScreenId) => void;
}

type ReviewStatus = 'Draft' | 'Submitted' | 'In review' | 'Approved' | 'Rejected';

interface ChangeRequest {
  id: string;
  title: string;
  reviewer: string;
  status: ReviewStatus;
}

interface NotificationItem {
  id: string;
  kind: string;
  text: string;
  read: boolean;
  tone: 'bronze' | 'primary' | 'muted';
}

interface ThreadItem {
  id: string;
  author: string;
  tag: string;
  time: string;
  text: string;
  attachment?: string;
  reply?: { author: string; text: string };
}

const INITIAL_CRS: ChangeRequest[] = [
  {
    id: 'CR-048',
    title: 'Increase South Curtain Mullion Depth to 150 mm (WN-101)',
    reviewer: 'David Kim, PE',
    status: 'In review',
  },
  {
    id: 'CR-049',
    title: 'Relocate DALI-2 Lighting Driver Hatch to Utility Soffit',
    reviewer: 'Elena Vance, AIA',
    status: 'Submitted',
  },
  {
    id: 'CR-046',
    title: 'Align Limestone Coursing with W14x90 Grid B-2',
    reviewer: 'David Kim, PE',
    status: 'Approved',
  },
  {
    id: 'CR-050',
    title: 'Upgrade Primary Suite Terrace Guardrail to 19 mm Low-Iron',
    reviewer: 'Sofia Laurent',
    status: 'Draft',
  },
  {
    id: 'CR-044',
    title: 'Reduce Great Room Acoustic Slab Isolation Layer',
    reviewer: 'Elena Vance, AIA',
    status: 'Rejected',
  },
];

const INITIAL_NOTIFICATIONS: NotificationItem[] = [
  {
    id: 'N1',
    kind: 'MODEL UPDATE',
    text: 'David Kim updated W18x50 Girder camber to 12 mm.',
    read: false,
    tone: 'bronze',
  },
  {
    id: 'N2',
    kind: 'APPROVAL REQUEST',
    text: 'CR-048 awaits structural sign-off from David Kim.',
    read: false,
    tone: 'primary',
  },
  {
    id: 'N3',
    kind: 'NEW COMMENT',
    text: 'Priya Nair replied on ELC-L120 ceiling reveal.',
    read: false,
    tone: 'muted',
  },
  {
    id: 'N4',
    kind: 'ASSIGNED TASK',
    text: 'Verify south glazing sill detail assigned to Elena.',
    read: false,
    tone: 'muted',
  },
];

const INITIAL_COLLAB_THREADS: ThreadItem[] = [
  {
    id: 'T1',
    author: 'Elena Vance',
    tag: 'W-104',
    time: '14m ago',
    text: 'Updated south wall sill detail for 150 mm curtain mullion clearance.',
    attachment: 'Sill_Detail_W104.pdf',
    reply: {
      author: 'David Kim:',
      text: 'Confirmed anchor clearance at Grid B-2.',
    },
  },
];

const WORKFLOW_STAGES: Array<'All' | ReviewStatus> = [
  'All',
  'Draft',
  'Submitted',
  'In review',
  'Approved',
  'Rejected',
];

export function CollaborationCenterScreen({ onNavigate }: CollaborationCenterScreenProps) {
  const [workflowFilter, setWorkflowFilter] = useState<'All' | ReviewStatus>('All');
  const [changeRequests, setChangeRequests] = useState<ChangeRequest[]>(INITIAL_CRS);
  const [notifications, setNotifications] = useState<NotificationItem[]>(INITIAL_NOTIFICATIONS);
  const [threads, setThreads] = useState<ThreadItem[]>(INITIAL_COLLAB_THREADS);
  const [replyInput, setReplyInput] = useState('');

  const visibleRequests =
    workflowFilter === 'All'
      ? changeRequests
      : changeRequests.filter((cr) => cr.status === workflowFilter);

  const unreadCount = notifications.filter((n) => !n.read).length;

  function handleApprove(id: string) {
    setChangeRequests((prev) =>
      prev.map((cr) => (cr.id === id ? { ...cr, status: 'Approved' } : cr)),
    );
  }

  function handleSubmitDraft(id: string) {
    setChangeRequests((prev) =>
      prev.map((cr) => (cr.id === id ? { ...cr, status: 'Submitted' } : cr)),
    );
  }

  function toggleNotificationRead(id: string) {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true } : n)),
    );
  }

  function handlePostReply(e: FormEvent) {
    e.preventDefault();
    const val = replyInput.trim();
    if (!val) return;
    const match = val.match(/@([A-Za-z0-9-]+)/);
    const tag = match ? match[1].toUpperCase() : 'PROJECT';
    setThreads((prev) => [
      ...prev,
      {
        id: `T-${Date.now()}`,
        author: 'Elena Vance',
        tag,
        time: 'Just now',
        text: val,
      },
    ]);
    setReplyInput('');
  }

  function getStatusBadgeClass(status: ReviewStatus): string {
    switch (status) {
      case 'In review':
        return 'px-gutter-xs py-gutter-xs bg-bronze-95 border border-warning rounded-xs font-mono text-mono-sm text-warning';
      case 'Submitted':
        return 'px-gutter-xs py-gutter-xs bg-light-surface-container rounded-xs font-mono text-mono-sm text-light-on-surface';
      case 'Approved':
        return 'px-gutter-xs py-gutter-xs bg-light-surface-container-low border border-success rounded-xs font-mono text-mono-sm text-success';
      case 'Rejected':
        return 'px-gutter-xs py-gutter-xs bg-light-surface-container-low border border-error rounded-xs font-mono text-mono-sm text-error';
      default:
        return 'px-gutter-xs py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-mono text-mono-sm text-light-outline';
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface">
      <header className="bg-light-primary text-light-on-primary border-b border-navy-20 px-gutter-md py-gutter-sm flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex items-center gap-gutter-md">
          <BrandLogo onNavigate={onNavigate} variant="dark" />
          <div className="flex items-center gap-gutter-sm">
            <span className="font-body text-title-sm text-white">Collaboration Center</span>
            <span className="hidden sm:inline font-mono text-mono-sm text-bronze-80">
              SONORAN RIDGE RESIDENCE · REV 04.2
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-sm">
          <button
            type="button"
            onClick={() => onNavigate('version-control')}
            className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs bg-navy-20 border border-navy-20 text-warm-ivory hover:text-white rounded-xs font-label text-label-sm uppercase whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
              grid_view
            </span>
            <span>Version Studio</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('clash-studio')}
            className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs bg-navy-20 border border-navy-20 text-warm-ivory hover:text-white rounded-xs font-label text-label-sm uppercase whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
              view_in_ar
            </span>
            <span>3D Workspace</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('engineering')}
            className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs bg-light-secondary text-light-on-secondary rounded-xs font-label text-label-sm uppercase whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
              engineering
            </span>
            <span>Engineering</span>
          </button>
          <WorkspaceSwitcher currentScreen="collaboration" onNavigate={onNavigate} variant="dark" />
        </div>
      </header>

      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 bg-light-surface">
        <aside className="lg:col-span-4 xl:col-span-3 bg-light-surface-container-lowest border-b lg:border-b-0 lg:border-r border-light-outline-variant flex flex-col">
          <section className="p-gutter-md border-b border-light-outline-variant flex flex-col gap-gutter-sm">
            <div className="flex items-center justify-between">
              <span className="font-label text-label-md uppercase text-light-on-surface">
                Team Members
              </span>
              <span className="font-mono text-mono-sm text-success">3 ONLINE · 1 OFFLINE</span>
            </div>

            <div className="flex flex-col divide-y divide-light-outline-variant">
              <div className="py-gutter-sm flex items-center justify-between gap-gutter-sm">
                <div className="flex items-center gap-gutter-sm">
                  <SafeImage
                    src={IMAGES.avatarElena}
                    alt="Elena Vance"
                    className="w-9 h-9 rounded-full object-cover border border-light-outline-variant shrink-0"
                  />
                  <div>
                    <p className="font-body text-body-sm text-light-on-surface">Elena Vance, AIA</p>
                    <p className="font-mono text-mono-sm text-light-outline">
                      Principal · Architecture
                    </p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-gutter-xs font-mono text-mono-sm text-success">
                  <span className="w-1.5 h-1.5 rounded-full bg-success" />
                  Online
                </span>
              </div>

              <div className="py-gutter-sm flex items-center justify-between gap-gutter-sm">
                <div className="flex items-center gap-gutter-sm">
                  <SafeImage
                    src={IMAGES.avatarDavid}
                    alt="David Kim"
                    className="w-9 h-9 rounded-full object-cover border border-light-outline-variant shrink-0"
                  />
                  <div>
                    <p className="font-body text-body-sm text-light-on-surface">David Kim, PE</p>
                    <p className="font-mono text-mono-sm text-light-outline">
                      Partner · Structural
                    </p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-gutter-xs font-mono text-mono-sm text-success">
                  <span className="w-1.5 h-1.5 rounded-full bg-success" />
                  Online
                </span>
              </div>

              <div className="py-gutter-sm flex items-center justify-between gap-gutter-sm">
                <div className="flex items-center gap-gutter-sm">
                  <SafeImage
                    src={IMAGES.avatarPriya}
                    alt="Priya Nair"
                    className="w-9 h-9 rounded-full object-cover border border-light-outline-variant shrink-0"
                  />
                  <div>
                    <p className="font-body text-body-sm text-light-on-surface">Priya Nair, EE</p>
                    <p className="font-mono text-mono-sm text-light-outline">Lead · Electrical</p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-gutter-xs font-mono text-mono-sm text-success">
                  <span className="w-1.5 h-1.5 rounded-full bg-success" />
                  Online
                </span>
              </div>

              <div className="py-gutter-sm flex items-center justify-between gap-gutter-sm">
                <div className="flex items-center gap-gutter-sm">
                  <SafeImage
                    src={IMAGES.avatarSofia}
                    alt="Sofia Laurent"
                    className="w-9 h-9 rounded-full object-cover border border-light-outline-variant shrink-0"
                  />
                  <div>
                    <p className="font-body text-body-sm text-light-on-surface">Sofia Laurent</p>
                    <p className="font-mono text-mono-sm text-light-outline">
                      Director · Interior
                    </p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-gutter-xs font-mono text-mono-sm text-light-outline">
                  <span className="w-1.5 h-1.5 rounded-full bg-light-outline" />
                  Offline
                </span>
              </div>
            </div>
          </section>

          <section className="p-gutter-md border-b border-light-outline-variant bg-light-surface-container-low flex flex-col gap-gutter-sm">
            <span className="font-label text-label-md uppercase text-bronze-40">
              Active Collaboration
            </span>
            <div className="p-gutter-sm bg-white border border-light-outline-variant rounded-xs flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm uppercase text-light-outline">
                ACTIVE PROJECT
              </span>
              <span className="font-body text-body-sm text-light-on-surface">
                Sonoran Ridge Residence · Sheet A-101
              </span>
            </div>
            <div className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm uppercase text-light-outline">
                Currently Editing &amp; Recent
              </span>
              <button
                type="button"
                onClick={() => onNavigate('engineering')}
                className="p-gutter-xs bg-white border border-light-outline-variant hover:border-light-secondary rounded-xs flex items-center justify-between cursor-pointer text-left"
              >
                <span className="font-mono text-mono-sm text-light-on-surface">
                  W-104 · South Wall
                </span>
                <span className="font-mono text-mono-sm text-bronze-40">Elena · Live</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('engineering')}
                className="p-gutter-xs bg-white border border-light-outline-variant hover:border-light-secondary rounded-xs flex items-center justify-between cursor-pointer text-left"
              >
                <span className="font-mono text-mono-sm text-light-on-surface">
                  C-202 · Steel Column
                </span>
                <span className="font-mono text-mono-sm text-light-outline">David · 4m ago</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('engineering')}
                className="p-gutter-xs bg-white border border-light-outline-variant hover:border-light-secondary rounded-xs flex items-center justify-between cursor-pointer text-left"
              >
                <span className="font-mono text-mono-sm text-light-on-surface">
                  ELC-L120 · Track
                </span>
                <span className="font-mono text-mono-sm text-light-outline">Priya · 12m ago</span>
              </button>
            </div>
          </section>

          <section className="p-gutter-md flex flex-col gap-gutter-sm">
            <div className="flex items-center justify-between">
              <span className="font-label text-label-md uppercase text-light-on-surface">
                Notifications
              </span>
              <span className="font-mono text-mono-sm text-bronze-40 tabular-nums">
                {unreadCount} UNREAD
              </span>
            </div>
            <div className="flex flex-col gap-gutter-xs">
              {notifications.map((note) => (
                <button
                  key={note.id}
                  type="button"
                  onClick={() => toggleNotificationRead(note.id)}
                  className={`p-gutter-sm border rounded-xs text-left transition-colors cursor-pointer ${
                    note.read
                      ? 'bg-white border-light-outline-variant opacity-75'
                      : 'bg-light-surface-container-low border-light-outline-variant hover:border-light-secondary'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`font-label text-label-sm uppercase block ${
                        note.tone === 'bronze'
                          ? 'text-bronze-40'
                          : note.tone === 'primary'
                            ? 'text-light-primary'
                            : 'text-light-outline'
                      }`}
                    >
                      {note.kind}
                    </span>
                    {!note.read && (
                      <span className="font-mono text-mono-sm text-bronze-40">NEW</span>
                    )}
                  </div>
                  <p className="font-body text-body-sm text-light-on-surface text-balance">
                    {note.text}
                  </p>
                </button>
              ))}
            </div>
          </section>
        </aside>

        <main className="lg:col-span-8 xl:col-span-9 p-gutter-md flex flex-col gap-gutter-lg">
          <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-md">
            <div className="flex flex-wrap items-center justify-between gap-gutter-sm border-b border-light-outline-variant pb-gutter-sm">
              <div>
                <span className="font-label text-label-sm uppercase text-bronze-40 block">
                  REVIEW WORKFLOW
                </span>
                <h1 className="font-headline text-headline-sm text-light-on-surface">
                  Change Requests
                </h1>
              </div>

              <div className="flex flex-wrap items-center gap-gutter-xs">
                {WORKFLOW_STAGES.map((stage) => {
                  const active = workflowFilter === stage;
                  return (
                    <button
                      key={stage}
                      type="button"
                      onClick={() => setWorkflowFilter(stage)}
                      className={`px-gutter-sm py-gutter-xs rounded-xs font-label text-label-sm uppercase whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'bg-light-primary text-light-on-primary'
                          : 'bg-light-surface-container-low border border-light-outline-variant text-light-on-surface-variant hover:border-light-secondary'
                      }`}
                    >
                      {stage === 'All' ? `All (${changeRequests.length})` : stage}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="w-full overflow-x-auto">
              <table className="w-full min-w-[620px] text-left border-collapse">
                <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                  <tr>
                    <th
                      scope="col"
                      className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase text-light-on-surface-variant"
                    >
                      ID
                    </th>
                    <th
                      scope="col"
                      className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase text-light-on-surface-variant"
                    >
                      Submitted Change
                    </th>
                    <th
                      scope="col"
                      className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase text-light-on-surface-variant"
                    >
                      Assigned Reviewer
                    </th>
                    <th
                      scope="col"
                      className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase text-light-on-surface-variant"
                    >
                      Review Status
                    </th>
                    <th
                      scope="col"
                      className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase text-light-on-surface-variant text-right"
                    >
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant font-body text-body-sm">
                  {visibleRequests.map((cr) => (
                    <tr key={cr.id} className="hover:bg-light-surface-container-low">
                      <td className="px-gutter-sm py-gutter-sm font-mono text-mono-sm text-bronze-40">
                        {cr.id}
                      </td>
                      <td className="px-gutter-sm py-gutter-sm text-light-on-surface">{cr.title}</td>
                      <td className="px-gutter-sm py-gutter-sm text-light-on-surface-variant">
                        {cr.reviewer}
                      </td>
                      <td className="px-gutter-sm py-gutter-sm">
                        <span className={getStatusBadgeClass(cr.status)}>{cr.status}</span>
                      </td>
                      <td className="px-gutter-sm py-gutter-sm text-right">
                        {cr.status === 'In review' || cr.status === 'Submitted' ? (
                          <button
                            type="button"
                            onClick={() => handleApprove(cr.id)}
                            className="px-gutter-sm py-gutter-xs bg-light-primary text-light-on-primary hover:bg-navy-20 rounded-xs font-label text-label-sm uppercase whitespace-nowrap cursor-pointer"
                          >
                            Approve
                          </button>
                        ) : cr.status === 'Draft' ? (
                          <button
                            type="button"
                            onClick={() => handleSubmitDraft(cr.id)}
                            className="px-gutter-sm py-gutter-xs bg-light-surface-container-low border border-light-outline-variant hover:border-light-secondary text-light-on-surface rounded-xs font-label text-label-sm uppercase whitespace-nowrap cursor-pointer"
                          >
                            Submit
                          </button>
                        ) : cr.status === 'Approved' ? (
                          <span className="font-mono text-mono-sm text-light-outline">Signed</span>
                        ) : (
                          <span className="font-mono text-mono-sm text-error">Closed</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-gutter-md">
            <section className="xl:col-span-7 bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm">
              <div className="flex items-center justify-between border-b border-light-outline-variant pb-gutter-xs">
                <h2 className="font-headline text-headline-sm text-light-on-surface">
                  Task Management
                </h2>
                <span className="font-mono text-mono-sm text-light-outline">4 ACTIVE TASKS</span>
              </div>

              <div className="w-full overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                    <tr>
                      <th
                        scope="col"
                        className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase text-light-on-surface-variant"
                      >
                        Task Title
                      </th>
                      <th
                        scope="col"
                        className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase text-light-on-surface-variant"
                      >
                        Assigned
                      </th>
                      <th
                        scope="col"
                        className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase text-light-on-surface-variant"
                      >
                        Due
                      </th>
                      <th
                        scope="col"
                        className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase text-light-on-surface-variant"
                      >
                        Priority
                      </th>
                      <th
                        scope="col"
                        className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase text-light-on-surface-variant"
                      >
                        Progress
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-light-outline-variant font-body text-body-sm">
                    <tr>
                      <td className="px-gutter-sm py-gutter-sm text-light-on-surface">
                        Verify south glazing sill thermal break
                      </td>
                      <td className="px-gutter-sm py-gutter-sm text-light-on-surface-variant">
                        Elena Vance
                      </td>
                      <td className="px-gutter-sm py-gutter-sm font-mono text-mono-sm tabular-nums">
                        Dec 16
                      </td>
                      <td className="px-gutter-sm py-gutter-sm font-mono text-mono-sm text-error">
                        High
                      </td>
                      <td className="px-gutter-sm py-gutter-sm font-mono text-mono-sm tabular-nums">
                        75%
                      </td>
                    </tr>
                    <tr>
                      <td className="px-gutter-sm py-gutter-sm text-light-on-surface">
                        Approve W18x50 anchor bolt layout
                      </td>
                      <td className="px-gutter-sm py-gutter-sm text-light-on-surface-variant">
                        David Kim
                      </td>
                      <td className="px-gutter-sm py-gutter-sm font-mono text-mono-sm tabular-nums">
                        Dec 17
                      </td>
                      <td className="px-gutter-sm py-gutter-sm font-mono text-mono-sm text-bronze-40">
                        Medium
                      </td>
                      <td className="px-gutter-sm py-gutter-sm font-mono text-mono-sm tabular-nums">
                        60%
                      </td>
                    </tr>
                    <tr>
                      <td className="px-gutter-sm py-gutter-sm text-light-on-surface">
                        Balance DALI-2 lighting Panel LP-1
                      </td>
                      <td className="px-gutter-sm py-gutter-sm text-light-on-surface-variant">
                        Priya Nair
                      </td>
                      <td className="px-gutter-sm py-gutter-sm font-mono text-mono-sm tabular-nums">
                        Dec 18
                      </td>
                      <td className="px-gutter-sm py-gutter-sm font-mono text-mono-sm text-bronze-40">
                        Medium
                      </td>
                      <td className="px-gutter-sm py-gutter-sm font-mono text-mono-sm tabular-nums">
                        40%
                      </td>
                    </tr>
                    <tr>
                      <td className="px-gutter-sm py-gutter-sm text-light-on-surface">
                        Confirm travertine slab lot #04
                      </td>
                      <td className="px-gutter-sm py-gutter-sm text-light-on-surface-variant">
                        Sofia Laurent
                      </td>
                      <td className="px-gutter-sm py-gutter-sm font-mono text-mono-sm tabular-nums">
                        Dec 20
                      </td>
                      <td className="px-gutter-sm py-gutter-sm font-mono text-mono-sm text-light-outline">
                        Low
                      </td>
                      <td className="px-gutter-sm py-gutter-sm font-mono text-mono-sm tabular-nums">
                        100%
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </section>

            <section className="xl:col-span-5 bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm">
              <div className="flex flex-wrap items-center justify-between gap-gutter-xs border-b border-light-outline-variant pb-gutter-xs">
                <h2 className="font-headline text-headline-sm text-light-on-surface">
                  Comments &amp; Threads
                </h2>
                <span className="font-mono text-mono-sm text-bronze-40">ELEMENT + PROJECT</span>
              </div>

              <div className="flex flex-col gap-gutter-sm">
                {threads.map((item) => (
                  <div
                    key={item.id}
                    className="p-gutter-sm bg-light-surface-container-low border border-light-outline-variant rounded-xs flex flex-col gap-gutter-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-body text-body-sm text-light-on-surface">
                        {item.author} ·{' '}
                        <span className="font-mono text-mono-sm text-bronze-40">{item.tag}</span>
                      </span>
                      <span className="font-mono text-mono-sm text-light-outline">{item.time}</span>
                    </div>
                    <p className="font-body text-body-sm text-light-on-surface-variant">
                      {item.text}
                    </p>
                    {item.attachment && (
                      <div className="inline-flex items-center gap-gutter-xs px-gutter-xs py-gutter-xs bg-white border border-light-outline-variant rounded-xs w-fit">
                        <span
                          className="material-symbols-outlined text-[14px] text-bronze-40"
                          aria-hidden="true"
                        >
                          attach_file
                        </span>
                        <span className="font-mono text-mono-sm text-light-on-surface">
                          {item.attachment}
                        </span>
                      </div>
                    )}
                    {item.reply && (
                      <div className="mt-gutter-xs p-gutter-xs bg-white border border-light-outline-variant rounded-xs">
                        <p className="font-body text-body-sm text-light-on-surface-variant">
                          <span className="text-light-on-surface">{item.reply.author}</span>{' '}
                          {item.reply.text}
                        </p>
                      </div>
                    )}
                  </div>
                ))}
              </div>

              <form onSubmit={handlePostReply} className="mt-auto pt-gutter-xs flex items-center gap-gutter-xs">
                <input
                  type="text"
                  value={replyInput}
                  onChange={(e) => setReplyInput(e.target.value)}
                  placeholder="Reply or tag element (e.g. @W-104)..."
                  aria-label="Reply or tag element"
                  className="flex-1 px-gutter-sm py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-sm text-light-on-surface focus:outline-none focus:border-light-primary"
                />
                <button
                  type="submit"
                  className="px-gutter-md py-gutter-xs bg-light-primary text-light-on-primary rounded-xs font-label text-label-sm uppercase hover:bg-navy-20 cursor-pointer whitespace-nowrap"
                >
                  Post
                </button>
              </form>
            </section>
          </div>
        </main>
      </div>
    </div>
  );
}

// [src/screens/VersionControlCenterScreen.tsx]
interface VersionControlCenterScreenProps {
  onNavigate: (id: ScreenId) => void;
}

interface BranchInfo {
  name: string;
  tag: string;
  tagTone: 'success' | 'bronze' | 'muted';
}

interface SnapshotVersion {
  id: string;
  label: string;
  mode: 'Manual' | 'Auto';
  author: string;
  time: string;
  timestamp: string;
  snapshotType: string;
}

interface DiffEntry {
  id: string;
  kind: 'Added' | 'Removed' | 'Modified';
  badgeText: string;
  summary: string;
  location: string;
}

const BRANCHES: BranchInfo[] = [
  { name: 'Main Design', tag: 'DEFAULT', tagTone: 'success' },
  { name: 'Modern Layout', tag: 'REV 04.1', tagTone: 'muted' },
  { name: 'Open Kitchen Alternative', tag: 'IN REVIEW', tagTone: 'bronze' },
  { name: 'Budget Optimized Layout', tag: 'DRAFT', tagTone: 'muted' },
];

const INITIAL_VERSIONS: SnapshotVersion[] = [
  {
    id: 'REV 04.2',
    label: 'REV 04.2 · Open Kitchen',
    mode: 'Manual',
    author: 'Elena Vance, AIA',
    time: '18m ago',
    timestamp: 'Dec 13, 18:24',
    snapshotType: 'Manual Save Point',
  },
  {
    id: 'AUTO-184',
    label: 'AUTO-184 · Beam Camber',
    mode: 'Auto',
    author: 'David Kim, PE',
    time: '2h ago',
    timestamp: 'Dec 13, 16:40',
    snapshotType: 'Automatic Snapshot',
  },
  {
    id: 'REV 04.1',
    label: 'REV 04.1 · Baseline',
    mode: 'Manual',
    author: 'Elena Vance, AIA',
    time: 'Yesterday',
    timestamp: 'Dec 12, 17:15',
    snapshotType: 'Manual Save Point',
  },
  {
    id: 'AUTO-179',
    label: 'AUTO-179 · Material Sync',
    mode: 'Auto',
    author: 'Sofia Laurent',
    time: 'Dec 11',
    timestamp: 'Dec 11, 14:05',
    snapshotType: 'Automatic Snapshot',
  },
];

const DIFF_ENTRIES: DiffEntry[] = [
  {
    id: 'D1',
    kind: 'Added',
    badgeText: 'Added Component',
    summary: 'WN-204 · Clerestory Glazing Strip & ISL-102 Limestone Island',
    location: 'Level 01',
  },
  {
    id: 'D2',
    kind: 'Removed',
    badgeText: 'Removed Component',
    summary: 'W-112 · Non-load-bearing Kitchen Partition Wall',
    location: 'Grid B-3',
  },
  {
    id: 'D3',
    kind: 'Modified',
    badgeText: 'Modified Dimensions',
    summary: 'WN-101 · South Curtain Mullion Depth: 120 mm → 150 mm',
    location: 'South Elev.',
  },
  {
    id: 'D4',
    kind: 'Modified',
    badgeText: 'Changed Materials',
    summary: 'FLR-101 · European Oak Plank → Honed Desert Travertine',
    location: 'Great Room',
  },
  {
    id: 'D5',
    kind: 'Modified',
    badgeText: 'Updated Room Layout',
    summary: 'RM-102 · Kitchen & Dining merged into 680 sq ft open pavilion',
    location: 'Level 01',
  },
];

export function VersionControlCenterScreen({ onNavigate }: VersionControlCenterScreenProps) {
  const [selectedBranch, setSelectedBranch] = useState<string>('Open Kitchen Alternative');
  const [versions, setVersions] = useState<SnapshotVersion[]>(INITIAL_VERSIONS);
  const [selectedVersionId, setSelectedVersionId] = useState<string>('REV 04.2');
  const [diffFilter, setDiffFilter] = useState<'All' | 'Added' | 'Removed' | 'Modified'>('All');
  const [approvalState, setApprovalState] = useState<'In Review' | 'Merged · Approved' | 'Restored'>(
    'In Review',
  );
  const [comments, setComments] = useState([
    {
      author: 'David Kim, PE · 12m ago',
      text: 'Removing W-112 requires W18x50 girder span check—verified clear in REV 04.2.',
    },
  ]);
  const [commentInput, setCommentInput] = useState('');

  const activeVersion = versions.find((v) => v.id === selectedVersionId) || versions[0];

  const visibleDiffs =
    diffFilter === 'All' ? DIFF_ENTRIES : DIFF_ENTRIES.filter((d) => d.kind === diffFilter);

  function handleSaveManualSnapshot() {
    const nextNum = versions.length + 1;
    const newId = `REV 04.${nextNum - 1}`;
    const snap: SnapshotVersion = {
      id: newId,
      label: `${newId} · Studio Checkpoint`,
      mode: 'Manual',
      author: 'Elena Vance, AIA',
      time: 'Just now',
      timestamp: 'Dec 13, 19:02',
      snapshotType: 'Manual Save Point',
    };
    setVersions((prev) => [snap, ...prev]);
    setSelectedVersionId(newId);
    setApprovalState('In Review');
  }

  function handleRestorePrevious() {
    setSelectedVersionId('REV 04.1');
    setApprovalState('Restored');
  }

  function handleAddComment(e: FormEvent) {
    e.preventDefault();
    const val = commentInput.trim();
    if (!val) return;
    setComments((prev) => [...prev, { author: 'Elena Vance, AIA · Just now', text: val }]);
    setCommentInput('');
  }

  return (
    <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface">
      <header className="bg-light-primary text-light-on-primary border-b border-navy-20 px-gutter-md py-gutter-sm flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex items-center gap-gutter-md">
          <BrandLogo onNavigate={onNavigate} variant="dark" />
          <div className="flex items-center gap-gutter-sm">
            <span className="font-body text-title-sm text-white">Version Control Center</span>
            <span className="hidden sm:inline font-mono text-mono-sm text-bronze-80 tabular-nums">
              SONORAN RIDGE RESIDENCE · {activeVersion.id}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-sm">
          <button
            type="button"
            onClick={handleSaveManualSnapshot}
            className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs bg-light-secondary text-light-on-secondary hover:bg-bronze-80 rounded-xs font-label text-label-sm uppercase whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
              bookmark_add
            </span>
            <span>Save Manual Snapshot</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('cost-estimation')}
            className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs bg-navy-20 border border-navy-20 text-warm-ivory hover:text-white rounded-xs font-label text-label-sm uppercase whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
              calculate
            </span>
            <span>Cost Impact</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('clash-studio')}
            className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs bg-navy-20 border border-navy-20 text-warm-ivory hover:text-white rounded-xs font-label text-label-sm uppercase whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
              view_in_ar
            </span>
            <span>3D Workspace</span>
          </button>
          <WorkspaceSwitcher
            currentScreen="version-control"
            onNavigate={onNavigate}
            variant="dark"
          />
        </div>
      </header>

      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 bg-light-surface">
        <aside className="lg:col-span-3 bg-light-surface-container-lowest border-b lg:border-b-0 lg:border-r border-light-outline-variant flex flex-col">
          <section className="p-gutter-md border-b border-light-outline-variant flex flex-col gap-gutter-sm">
            <div className="flex items-center justify-between">
              <span className="font-label text-label-md uppercase text-light-on-surface">
                Design Branches
              </span>
              <span className="font-mono text-mono-sm text-bronze-40 tabular-nums">
                {BRANCHES.length} BRANCHES
              </span>
            </div>
            <div className="flex flex-col gap-gutter-xs">
              {BRANCHES.map((br) => {
                const active = selectedBranch === br.name;
                return (
                  <button
                    key={br.name}
                    type="button"
                    onClick={() => setSelectedBranch(br.name)}
                    className={`w-full text-left px-gutter-sm py-gutter-xs rounded-xs flex items-center justify-between border cursor-pointer ${
                      active
                        ? 'bg-ivory-95 border-light-secondary'
                        : 'bg-light-surface-container-low border-light-outline-variant hover:border-light-secondary'
                    }`}
                  >
                    <span className="inline-flex items-center gap-gutter-xs font-body text-body-sm text-light-on-surface">
                      <span
                        className={`material-symbols-outlined text-[15px] ${
                          active ? 'text-bronze-40' : 'text-light-outline'
                        }`}
                        aria-hidden="true"
                      >
                        fork_right
                      </span>
                      <span>{br.name}</span>
                    </span>
                    <span
                      className={`font-mono text-mono-sm ${
                        br.tagTone === 'success'
                          ? 'text-success'
                          : br.tagTone === 'bronze'
                            ? 'text-bronze-40'
                            : 'text-light-outline'
                      }`}
                    >
                      {br.tag}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="p-gutter-md flex flex-col gap-gutter-sm">
            <div className="flex items-center justify-between">
              <span className="font-label text-label-md uppercase text-light-on-surface">
                Version Timeline
              </span>
              <span className="font-mono text-mono-sm text-light-outline tabular-nums">
                {versions.length} SNAPSHOTS
              </span>
            </div>

            <div className="flex flex-col gap-gutter-xs">
              {versions.map((ver) => {
                const active = ver.id === activeVersion.id;
                return (
                  <button
                    key={ver.id}
                    type="button"
                    onClick={() => {
                      setSelectedVersionId(ver.id);
                      setApprovalState('In Review');
                    }}
                    className={`w-full text-left p-gutter-sm rounded-xs flex flex-col gap-gutter-xs border cursor-pointer ${
                      active
                        ? 'bg-ivory-95 border-light-secondary'
                        : 'bg-light-surface-container-low border-light-outline-variant hover:border-light-secondary'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-mono-sm text-light-on-surface tabular-nums">
                        {ver.label}
                      </span>
                      <span
                        className={`px-gutter-xs rounded-xs font-label text-label-sm uppercase ${
                          ver.mode === 'Manual'
                            ? 'bg-light-primary text-light-on-primary'
                            : 'bg-light-surface-container text-light-on-surface'
                        }`}
                      >
                        {ver.mode}
                      </span>
                    </div>
                    <span className="font-body text-body-sm text-light-on-surface-variant">
                      {ver.author} · {ver.time}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        </aside>

        <main className="lg:col-span-6 p-gutter-md flex flex-col gap-gutter-md bg-light-surface">
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm border-b border-light-outline-variant pb-gutter-sm">
            <div>
              <span className="font-label text-label-sm uppercase text-bronze-40 block">
                SIDE-BY-SIDE MODEL COMPARISON
              </span>
              <h1 className="font-headline text-headline-sm text-light-on-surface text-balance">
                REV 04.1 vs {activeVersion.id} ({selectedBranch})
              </h1>
            </div>
            <span className="px-gutter-sm py-gutter-xs bg-bronze-95 border border-muted-bronze text-bronze-30 rounded-xs font-mono text-mono-sm tabular-nums">
              12 COMPONENT DELTAS
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
            <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs overflow-hidden flex flex-col">
              <div className="px-gutter-sm py-gutter-xs bg-light-primary text-light-on-primary flex items-center justify-between">
                <span className="font-mono text-mono-sm tabular-nums">BASE · REV 04.1</span>
                <span className="font-label text-label-sm uppercase text-warm-ivory">
                  Main Design
                </span>
              </div>
              <SafeImage
                src={IMAGES.bim3dCutaway}
                alt="Base 3D Model REV 04.1"
                className="w-full h-48 object-cover block"
              />
              <div className="p-gutter-sm bg-light-surface-container-low border-t border-light-outline-variant flex items-center justify-between font-mono text-mono-sm text-light-outline tabular-nums">
                <span>4,780 SQ FT</span>
                <span>43 WALLS · 22 WINDOWS</span>
              </div>
            </div>

            <div className="bg-light-surface-container-lowest border border-light-secondary rounded-xs overflow-hidden flex flex-col">
              <div className="px-gutter-sm py-gutter-xs bg-light-primary text-light-on-primary flex items-center justify-between">
                <span className="font-mono text-mono-sm text-bronze-80 tabular-nums">
                  COMPARE · {activeVersion.id}
                </span>
                <span className="font-label text-label-sm uppercase text-bronze-80 truncate max-w-[140px]">
                  {selectedBranch}
                </span>
              </div>
              <SafeImage
                src={IMAGES.bim3dCutaway}
                alt={`Compared 3D Model ${activeVersion.id}`}
                className="w-full h-48 object-cover block"
              />
              <div className="p-gutter-sm bg-ivory-95 border-t border-light-outline-variant flex items-center justify-between font-mono text-mono-sm text-light-on-surface tabular-nums">
                <span>4,820 SQ FT (+40)</span>
                <span>42 WALLS · 24 WINDOWS</span>
              </div>
            </div>
          </div>

          <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm">
            <div className="flex flex-wrap items-center justify-between gap-gutter-sm border-b border-light-outline-variant pb-gutter-xs">
              <h2 className="font-headline text-title-lg text-light-on-surface">
                Component-Level Changes
              </h2>
              <div className="flex flex-wrap gap-gutter-xs">
                {(['All', 'Added', 'Removed', 'Modified'] as const).map((kind) => {
                  const active = diffFilter === kind;
                  const toneColor =
                    kind === 'Added'
                      ? 'text-success'
                      : kind === 'Removed'
                        ? 'text-error'
                        : kind === 'Modified'
                          ? 'text-bronze-40'
                          : 'text-light-on-surface';
                  return (
                    <button
                      key={kind}
                      type="button"
                      onClick={() => setDiffFilter(kind)}
                      className={`px-gutter-xs py-gutter-xs rounded-xs font-label text-label-sm uppercase whitespace-nowrap cursor-pointer ${
                        active
                          ? 'bg-light-primary text-light-on-primary'
                          : `bg-light-surface-container-low border border-light-outline-variant ${toneColor}`
                      }`}
                    >
                      {kind}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col divide-y divide-light-outline-variant">
              {visibleDiffs.map((entry) => (
                <div
                  key={entry.id}
                  className="py-gutter-sm flex items-start justify-between gap-gutter-sm"
                >
                  <div>
                    <span
                      className={`px-gutter-xs rounded-xs font-label text-label-sm uppercase mr-1.5 ${
                        entry.kind === 'Added'
                          ? 'bg-success text-on-success'
                          : entry.kind === 'Removed'
                            ? 'bg-error text-on-error'
                            : 'bg-bronze-95 text-bronze-30 border border-muted-bronze'
                      }`}
                    >
                      {entry.badgeText}
                    </span>
                    <span className="font-body text-body-sm text-light-on-surface">
                      {entry.summary}
                    </span>
                  </div>
                  <span className="font-mono text-mono-sm text-light-outline shrink-0">
                    {entry.location}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </main>

        <aside className="lg:col-span-3 bg-light-surface-container-lowest border-t lg:border-t-0 lg:border-l border-light-outline-variant p-gutter-md flex flex-col justify-between gap-gutter-md">
          <div className="flex flex-col gap-gutter-md">
            <div className="flex items-start justify-between gap-gutter-sm border-b border-light-outline-variant pb-gutter-sm">
              <div>
                <span className="font-label text-label-sm uppercase text-light-outline block">
                  Revision Details
                </span>
                <h2 className="font-headline text-title-lg text-light-on-surface">
                  {activeVersion.id}
                </h2>
              </div>
              <span
                className={`px-gutter-xs py-gutter-xs rounded-xs font-label text-label-sm uppercase ${
                  approvalState === 'Merged · Approved'
                    ? 'bg-success text-on-success'
                    : approvalState === 'Restored'
                      ? 'bg-light-primary text-light-on-primary'
                      : 'bg-bronze-95 border border-muted-bronze text-bronze-30'
                }`}
              >
                {approvalState}
              </span>
            </div>

            <div className="flex flex-col gap-gutter-xs font-body text-body-sm">
              <div className="flex justify-between py-gutter-xs border-b border-light-outline-variant gap-2">
                <span className="text-light-outline">Branch</span>
                <span className="font-mono text-mono-sm text-light-on-surface text-right">
                  {selectedBranch}
                </span>
              </div>
              <div className="flex justify-between py-gutter-xs border-b border-light-outline-variant">
                <span className="text-light-outline">Author</span>
                <span className="text-light-on-surface">{activeVersion.author}</span>
              </div>
              <div className="flex justify-between py-gutter-xs border-b border-light-outline-variant">
                <span className="text-light-outline">Timestamp</span>
                <span className="font-mono text-mono-sm text-light-on-surface tabular-nums">
                  {activeVersion.timestamp}
                </span>
              </div>
              <div className="flex justify-between py-gutter-xs border-b border-light-outline-variant">
                <span className="text-light-outline">Snapshot Type</span>
                <span className="font-mono text-mono-sm text-light-on-surface">
                  {activeVersion.snapshotType}
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <button
                type="button"
                onClick={() => setApprovalState('Merged · Approved')}
                className="w-full inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-sm bg-light-primary text-light-on-primary hover:bg-navy-20 rounded-xs font-label text-label-md uppercase cursor-pointer"
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  merge
                </span>
                <span>Review &amp; Merge to Main</span>
              </button>
              <button
                type="button"
                onClick={handleRestorePrevious}
                className="w-full inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-xs bg-light-surface-container-low border border-light-outline-variant hover:border-light-secondary rounded-xs font-label text-label-sm uppercase text-light-on-surface cursor-pointer"
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  restore
                </span>
                <span>Restore Previous Version</span>
              </button>
            </div>

            <div className="flex flex-col gap-gutter-xs border-t border-light-outline-variant pt-gutter-sm">
              <span className="font-label text-label-sm uppercase text-light-outline">
                Revision Comments
              </span>
              <div className="flex flex-col gap-gutter-xs">
                {comments.map((c, idx) => (
                  <div
                    key={idx}
                    className="p-gutter-sm bg-light-surface-container-low border border-light-outline-variant rounded-xs"
                  >
                    <span className="font-mono text-mono-sm text-bronze-40 block">{c.author}</span>
                    <p className="font-body text-body-sm text-light-on-surface-variant text-pretty">
                      {c.text}
                    </p>
                  </div>
                ))}
              </div>
              <form onSubmit={handleAddComment} className="flex gap-gutter-xs pt-gutter-xs">
                <input
                  type="text"
                  value={commentInput}
                  onChange={(e) => setCommentInput(e.target.value)}
                  placeholder="Add revision note..."
                  aria-label="Add revision note"
                  className="flex-1 px-gutter-sm py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-sm focus:outline-none focus:border-light-primary"
                />
                <button
                  type="submit"
                  className="px-gutter-sm py-gutter-xs bg-light-secondary text-light-on-secondary rounded-xs font-label text-label-sm uppercase cursor-pointer"
                >
                  Post
                </button>
              </form>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

// [src/screens/QuantityCostEstimationScreen.tsx]
interface QuantityCostEstimationScreenProps {
  onNavigate: (id: ScreenId) => void;
}

type VersionKey = 'rev042' | 'rev041' | 'budget';

interface TakeoffRow {
  id: string;
  comp: string;
  mat: string;
  floor: 'Level 01' | 'Level 02';
  qty: number;
  unit: string;
  rate: number;
  labour: number;
}

const INITIAL_ROWS: TakeoffRow[] = [
  { id: 'T1', comp: 'Foundation & Slabs', mat: 'Concrete', floor: 'Level 01', qty: 185, unit: 'm³', rate: 1120, labour: 134800 },
  { id: 'T2', comp: 'Structural Framing', mat: 'Steel', floor: 'Level 02', qty: 42, unit: 'Tons', rate: 4850, labour: 94700 },
  { id: 'T3', comp: 'Perimeter Walls', mat: 'Bricks', floor: 'Level 01', qty: 6410, unit: 'sq ft', rate: 24, labour: 60960 },
  { id: 'T4', comp: 'Curtain & Punched Glazing', mat: 'Glass', floor: 'Level 01', qty: 24, unit: 'Units', rate: 8400, labour: 62900 },
  { id: 'T5', comp: 'Travertine & Oak Floors', mat: 'Flooring', floor: 'Level 02', qty: 4820, unit: 'sq ft', rate: 22, labour: 52160 },
  { id: 'T6', comp: 'Interior Coating', mat: 'Paint', floor: 'Level 01', qty: 9200, unit: 'sq ft', rate: 4.5, labour: 33200 },
];

const INITIAL_LABOUR_SUM = INITIAL_ROWS.reduce((acc, r) => acc + r.labour, 0);

const VERSION_BASELINES: Record<
  VersionKey,
  { area: string; wall: string; doors: string; windows: string; qty: string; baseCost: number }
> = {
  rev042: {
    area: '4,820 sq ft',
    wall: '6,410 sq ft',
    doors: '18 Units',
    windows: '24 Units',
    qty: '312.4 Tons',
    baseCost: 1842500,
  },
  rev041: {
    area: '4,780 sq ft',
    wall: '6,550 sq ft',
    doors: '18 Units',
    windows: '22 Units',
    qty: '308.0 Tons',
    baseCost: 1812500,
  },
  budget: {
    area: '4,620 sq ft',
    wall: '6,180 sq ft',
    doors: '16 Units',
    windows: '20 Units',
    qty: '294.2 Tons',
    baseCost: 1695000,
  },
};

const MATERIAL_CATEGORIES = [
  { label: 'Concrete (Slabs & Footings)', amount: '$342,000', width: '78%', barClass: 'bg-light-primary' },
  { label: 'Steel (W-Shapes & Rebar)', amount: '$298,400', width: '66%', barClass: 'bg-light-secondary' },
  { label: 'Bricks & Limestone Masonry', amount: '$214,800', width: '52%', barClass: 'bg-bronze-40' },
  { label: 'Glass (Curtain Wall & Windows)', amount: '$264,500', width: '60%', barClass: 'bg-light-primary' },
  { label: 'Flooring (Travertine & Oak)', amount: '$158,200', width: '40%', barClass: 'bg-light-secondary' },
  { label: 'Paint & Interior Finishes', amount: '$74,600', width: '24%', barClass: 'bg-light-outline' },
  { label: 'Other Materials (MEP & Doors)', amount: '$490,000', width: '84%', barClass: 'bg-bronze-30' },
];

function formatUsd(n: number): string {
  return '$' + Math.round(n).toLocaleString('en-US');
}

export function QuantityCostEstimationScreen({ onNavigate }: QuantityCostEstimationScreenProps) {
  const [version, setVersion] = useState<VersionKey>('rev042');
  const [floorFilter, setFloorFilter] = useState<'All' | 'Level 01' | 'Level 02'>('All');
  const [rows, setRows] = useState<TakeoffRow[]>(INITIAL_ROWS);
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  const baseline = VERSION_BASELINES[version];

  const labourDelta = useMemo(() => {
    const currentSum = rows.reduce((acc, r) => acc + r.labour, 0);
    return currentSum - INITIAL_LABOUR_SUM;
  }, [rows]);

  const preliminaryTotal = baseline.baseCost + labourDelta;

  const filteredRows =
    floorFilter === 'All' ? rows : rows.filter((r) => r.floor === floorFilter);

  function handleLabourChange(id: string, value: string) {
    const parsed = Math.max(0, parseFloat(value) || 0);
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, labour: parsed } : r)));
  }

  function handleExportCsv() {
    const header = 'Component,Material,Floor,Quantity,Unit,Unit Rate USD,Labour USD,Estimated Total USD';
    const lines = rows.map((r) => {
      const total = Math.round(r.qty * r.rate + r.labour);
      return [
        `"${r.comp}"`,
        r.mat,
        r.floor,
        r.qty,
        r.unit,
        r.rate,
        r.labour,
        total,
      ].join(',');
    });
    const csv = [header, ...lines].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sonoran_ridge_takeoff_${version}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    setExportNotice(`Exported takeoff (${version.toUpperCase()})`);
  }

  return (
    <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface">
      <header className="bg-light-primary text-light-on-primary border-b border-navy-20 px-gutter-md py-gutter-sm flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex items-center gap-gutter-md">
          <BrandLogo onNavigate={onNavigate} variant="dark" />
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <span className="font-body text-title-sm text-white">Sonoran Ridge Residence</span>
            <span className="font-mono text-mono-sm text-bronze-80">
              QUANTITY &amp; COST ESTIMATION
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-sm">
          <select
            value={version}
            onChange={(e) => setVersion(e.target.value as VersionKey)}
            aria-label="Selected building version"
            className="px-gutter-sm py-gutter-xs bg-navy-20 border border-muted-bronze text-white rounded-xs font-mono text-mono-sm focus:outline-none"
          >
            <option value="rev042">REV 04.2 — Main Design</option>
            <option value="rev041">REV 04.1 — Baseline</option>
            <option value="budget">Budget Optimized Layout</option>
          </select>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs bg-light-secondary text-light-on-secondary hover:bg-bronze-80 rounded-xs font-label text-label-sm uppercase whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
              download
            </span>
            <span>Export Report</span>
          </button>
          <WorkspaceSwitcher
            currentScreen="cost-estimation"
            onNavigate={onNavigate}
            variant="dark"
          />
        </div>
      </header>

      <div className="bg-ivory-95 border-b border-light-outline-variant px-gutter-md py-gutter-xs flex flex-wrap items-center justify-between gap-gutter-sm">
        <div className="flex items-center gap-gutter-sm">
          <span className="material-symbols-outlined text-[16px] text-bronze-40" aria-hidden="true">
            info
          </span>
          <p className="font-body text-body-sm text-light-on-surface text-pretty">
            Preliminary estimate only — quantities and unit rates are derived from the active BIM
            model and remain subject to professional quantity surveyor and engineering verification.
          </p>
        </div>
        <span className="font-mono text-mono-sm text-bronze-40 tabular-nums">
          {exportNotice ?? 'PRELIMINARY · USD'}
        </span>
      </div>

      <main className="flex-1 p-gutter-md flex flex-col gap-gutter-md max-w-[1440px] w-full mx-auto">
        <section className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-gutter-sm">
          <div className="p-gutter-sm bg-light-surface-container-lowest border border-light-outline-variant rounded-xs">
            <span className="font-label text-label-sm uppercase text-light-outline block">
              Total Floor Area
            </span>
            <span className="font-mono text-title-lg text-light-on-surface tabular-nums">
              {baseline.area}
            </span>
          </div>
          <div className="p-gutter-sm bg-light-surface-container-lowest border border-light-outline-variant rounded-xs">
            <span className="font-label text-label-sm uppercase text-light-outline block">
              Wall Area
            </span>
            <span className="font-mono text-title-lg text-light-on-surface tabular-nums">
              {baseline.wall}
            </span>
          </div>
          <div className="p-gutter-sm bg-light-surface-container-lowest border border-light-outline-variant rounded-xs">
            <span className="font-label text-label-sm uppercase text-light-outline block">
              Door Count
            </span>
            <span className="font-mono text-title-lg text-light-on-surface tabular-nums">
              {baseline.doors}
            </span>
          </div>
          <div className="p-gutter-sm bg-light-surface-container-lowest border border-light-outline-variant rounded-xs">
            <span className="font-label text-label-sm uppercase text-light-outline block">
              Window Count
            </span>
            <span className="font-mono text-title-lg text-light-on-surface tabular-nums">
              {baseline.windows}
            </span>
          </div>
          <div className="p-gutter-sm bg-light-surface-container-lowest border border-light-outline-variant rounded-xs">
            <span className="font-label text-label-sm uppercase text-light-outline block">
              Material Quantity
            </span>
            <span className="font-mono text-title-lg text-light-on-surface tabular-nums">
              {baseline.qty}
            </span>
          </div>
          <div className="p-gutter-sm bg-ivory-95 border border-light-secondary rounded-xs">
            <span className="font-label text-label-sm uppercase text-bronze-40 block">
              Preliminary Cost
            </span>
            <span className="font-mono text-title-lg text-light-on-surface tabular-nums">
              {formatUsd(preliminaryTotal)}
            </span>
          </div>
        </section>

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-gutter-md">
          <section className="xl:col-span-8 bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm">
            <div className="flex flex-wrap items-center justify-between gap-gutter-sm border-b border-light-outline-variant pb-gutter-xs">
              <div>
                <h1 className="font-headline text-headline-sm text-light-on-surface">
                  Quantity Takeoff &amp; Cost Planning
                </h1>
                <span className="font-body text-body-sm text-light-outline">
                  Adjust labour cost inputs to preview preliminary totals
                </span>
              </div>
              <div className="flex items-center gap-gutter-xs">
                <select
                  value={floorFilter}
                  onChange={(e) =>
                    setFloorFilter(e.target.value as 'All' | 'Level 01' | 'Level 02')
                  }
                  aria-label="Filter by floor"
                  className="px-gutter-sm py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-sm focus:outline-none"
                >
                  <option value="All">All Floors</option>
                  <option value="Level 01">Level 01</option>
                  <option value="Level 02">Level 02</option>
                </select>
              </div>
            </div>

            <div className="w-full overflow-x-auto">
              <table className="w-full min-w-[680px] text-left border-collapse">
                <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                  <tr>
                    <th
                      scope="col"
                      className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase text-light-on-surface-variant"
                    >
                      Component
                    </th>
                    <th
                      scope="col"
                      className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase text-light-on-surface-variant"
                    >
                      Material
                    </th>
                    <th
                      scope="col"
                      className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase text-light-on-surface-variant"
                    >
                      Quantity
                    </th>
                    <th
                      scope="col"
                      className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase text-light-on-surface-variant"
                    >
                      Unit Rate
                    </th>
                    <th
                      scope="col"
                      className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase text-light-on-surface-variant"
                    >
                      Labour Input
                    </th>
                    <th
                      scope="col"
                      className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase text-light-on-surface-variant text-right"
                    >
                      Estimated Total
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant font-body text-body-sm">
                  {filteredRows.map((r) => {
                    const rowTotal = r.qty * r.rate + r.labour;
                    return (
                      <tr key={r.id}>
                        <td className="px-gutter-sm py-gutter-xs text-light-on-surface">
                          {r.comp}
                        </td>
                        <td className="px-gutter-sm py-gutter-xs text-light-outline">{r.mat}</td>
                        <td className="px-gutter-sm py-gutter-xs font-mono text-mono-sm tabular-nums">
                          {r.qty.toLocaleString('en-US')} {r.unit}
                        </td>
                        <td className="px-gutter-sm py-gutter-xs font-mono text-mono-sm tabular-nums">
                          {formatUsd(r.rate)}
                        </td>
                        <td className="px-gutter-sm py-gutter-xs">
                          <input
                            type="number"
                            value={r.labour}
                            onChange={(e) => handleLabourChange(r.id, e.target.value)}
                            aria-label={`Labour cost for ${r.comp}`}
                            className="w-28 px-gutter-xs py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-mono text-mono-sm tabular-nums focus:outline-none focus:border-light-primary"
                          />
                        </td>
                        <td className="px-gutter-sm py-gutter-xs font-mono text-mono-sm text-light-on-surface text-right tabular-nums">
                          {formatUsd(rowTotal)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          <section className="xl:col-span-4 bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm">
            <div className="flex items-center justify-between border-b border-light-outline-variant pb-gutter-xs">
              <h2 className="font-headline text-title-lg text-light-on-surface">
                Material Breakdown
              </h2>
              <span className="font-mono text-mono-sm text-bronze-40 tabular-nums">
                7 CATEGORIES
              </span>
            </div>

            <div className="flex flex-col gap-gutter-sm">
              {MATERIAL_CATEGORIES.map((cat) => (
                <div key={cat.label}>
                  <div className="flex justify-between font-body text-body-sm mb-1">
                    <span>{cat.label}</span>
                    <span className="font-mono tabular-nums">{cat.amount}</span>
                  </div>
                  <div className="w-full h-2 bg-light-surface-container rounded-xs overflow-hidden">
                    <div
                      className={`h-full ${cat.barClass}`}
                      style={{ width: cat.width }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-md">
          <section className="lg:col-span-6 bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm">
            <h2 className="font-headline text-title-lg text-light-on-surface">
              Floor-wise Cost Breakdown
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-sm">
              <div className="p-gutter-sm bg-light-surface-container-low border border-light-outline-variant rounded-xs">
                <span className="font-label text-label-sm uppercase text-light-outline block">
                  Level 01 · Main
                </span>
                <span className="font-mono text-title-md text-light-on-surface block tabular-nums">
                  $1,012,400
                </span>
                <span className="font-mono text-mono-sm text-bronze-40 tabular-nums">
                  2,840 SQ FT · 55%
                </span>
              </div>
              <div className="p-gutter-sm bg-light-surface-container-low border border-light-outline-variant rounded-xs">
                <span className="font-label text-label-sm uppercase text-light-outline block">
                  Level 02 · Wing
                </span>
                <span className="font-mono text-title-md text-light-on-surface block tabular-nums">
                  $648,100
                </span>
                <span className="font-mono text-mono-sm text-bronze-40 tabular-nums">
                  1,980 SQ FT · 35%
                </span>
              </div>
              <div className="p-gutter-sm bg-light-surface-container-low border border-light-outline-variant rounded-xs">
                <span className="font-label text-label-sm uppercase text-light-outline block">
                  Site &amp; Terrace
                </span>
                <span className="font-mono text-title-md text-light-on-surface block tabular-nums">
                  $182,000
                </span>
                <span className="font-mono text-mono-sm text-bronze-40 tabular-nums">
                  EXTERIOR · 10%
                </span>
              </div>
            </div>
          </section>

          <section className="lg:col-span-6 bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm">
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-title-lg text-light-on-surface">
                Version Cost Comparison
              </h2>
              <span className="font-mono text-mono-sm text-bronze-40 tabular-nums">
                REV 04.1 → REV 04.2
              </span>
            </div>
            <div className="w-full overflow-x-auto">
              <table className="w-full min-w-[460px] text-left border-collapse font-body text-body-sm">
                <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                  <tr>
                    <th
                      scope="col"
                      className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase text-light-on-surface-variant"
                    >
                      Revision Change
                    </th>
                    <th
                      scope="col"
                      className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase text-light-on-surface-variant"
                    >
                      Qty Delta
                    </th>
                    <th
                      scope="col"
                      className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase text-light-on-surface-variant text-right"
                    >
                      Cost Delta
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant">
                  <tr>
                    <td className="px-gutter-sm py-gutter-xs">South Curtain Wall Mullion 150 mm</td>
                    <td className="px-gutter-sm py-gutter-xs font-mono text-mono-sm tabular-nums">
                      +2 Windows
                    </td>
                    <td className="px-gutter-sm py-gutter-xs font-mono text-mono-sm text-bronze-40 text-right tabular-nums">
                      +$24,800
                    </td>
                  </tr>
                  <tr>
                    <td className="px-gutter-sm py-gutter-xs">Remove Kitchen Partition W-112</td>
                    <td className="px-gutter-sm py-gutter-xs font-mono text-mono-sm tabular-nums">
                      -140 sq ft
                    </td>
                    <td className="px-gutter-sm py-gutter-xs font-mono text-mono-sm text-success text-right tabular-nums">
                      -$6,200
                    </td>
                  </tr>
                  <tr>
                    <td className="px-gutter-sm py-gutter-xs">Honed Travertine Flooring Upgrade</td>
                    <td className="px-gutter-sm py-gutter-xs font-mono text-mono-sm tabular-nums">
                      680 sq ft
                    </td>
                    <td className="px-gutter-sm py-gutter-xs font-mono text-mono-sm text-bronze-40 text-right tabular-nums">
                      +$11,400
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}

// [src/screens/ProjectReportsScreen.tsx]
interface ProjectReportsScreenProps {
  onNavigate: (id: ScreenId) => void;
}

const REPORT_SECTIONS = [
  { id: 'sec-summary', label: '1. Project Summary Report' },
  { id: 'sec-engineering', label: '2. Engineering Progress Report' },
  { id: 'sec-revisions', label: '3. Design Revision Report' },
  { id: 'sec-clashes', label: '4. Clash and Issue Report' },
  { id: 'sec-quantities', label: '5. Quantity Estimation Report' },
  { id: 'sec-cost', label: '6. Material and Cost Report' },
  { id: 'sec-team', label: '7. Team Activity Report' },
  { id: 'sec-customer', label: '8. Customer Approval Report' },
];

const DISCIPLINE_PROGRESS = [
  { name: 'Architecture', lead: 'Architecture (Elena Vance)', pct: 92, bar: 'bg-light-primary' },
  { name: 'Structural', lead: 'Structural (David Kim)', pct: 84, bar: 'bg-light-secondary' },
  { name: 'Electrical', lead: 'Electrical (Priya Nair)', pct: 78, bar: 'bg-light-primary' },
  { name: 'Plumbing', lead: 'Plumbing', pct: 72, bar: 'bg-bronze-40' },
  { name: 'HVAC', lead: 'HVAC', pct: 70, bar: 'bg-light-outline' },
  { name: 'Interior Design', lead: 'Interior Design (Sofia Laurent)', pct: 88, bar: 'bg-light-secondary' },
];

export function ProjectReportsScreen({ onNavigate }: ProjectReportsScreenProps) {
  const [dateFilter, setDateFilter] = useState<'30d' | '7d' | 'rev04'>('30d');
  const [floorFilter, setFloorFilter] = useState<'All' | 'Level 01' | 'Level 02'>('All');
  const [discFilter, setDiscFilter] = useState<string>('All');
  const [activeSection, setActiveSection] = useState<string>('sec-summary');
  const [exportStatus, setExportStatus] = useState<string | null>(null);

  const visibleDisciplines =
    discFilter === 'All'
      ? DISCIPLINE_PROGRESS
      : DISCIPLINE_PROGRESS.filter((d) => d.name === discFilter);

  const areaDisplay =
    floorFilter === 'Level 01'
      ? '2,840 sq ft'
      : floorFilter === 'Level 02'
        ? '1,980 sq ft'
        : '4,820 sq ft';

  const costDisplay =
    floorFilter === 'Level 01'
      ? '$1,012,400'
      : floorFilter === 'Level 02'
        ? '$648,100'
        : '$1,842,500';

  function jumpToSection(id: string) {
    setActiveSection(id);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  function handleExportPdf() {
    setExportStatus('PDF report preview ready for export.');
    window.print();
  }

  function handleDownloadCsv() {
    const csvRows = [
      'Section,Metric,Value',
      `Project Summary,Overall Completion,68%`,
      `Project Summary,Gross Area (${floorFilter}),${areaDisplay}`,
      `Project Summary,Preliminary Estimate,${costDisplay}`,
      ...visibleDisciplines.map((d) => `Engineering Progress,${d.name},${d.pct}%`),
      'Clash Report,CL-104,Pipe intersects beam (Grid B-2) - Critical',
      'Clash Report,CL-105,Duct intersects shear pilaster - Critical',
    ].join('\n');
    const blob = new Blob([csvRows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sonoran_ridge_report_${dateFilter}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    setExportStatus('CSV dataset prepared from active filters.');
  }

  return (
    <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface">
      <header className="no-print bg-light-primary text-light-on-primary border-b border-navy-20 px-gutter-md py-gutter-sm flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex items-center gap-gutter-md">
          <BrandLogo onNavigate={onNavigate} variant="dark" />
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <span className="font-body text-title-sm text-white">Project Reports</span>
            <span className="font-mono text-mono-sm text-bronze-80 tabular-nums">
              SONORAN RIDGE RESIDENCE · REV 04.2
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-sm">
          <button
            type="button"
            onClick={handleExportPdf}
            className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs bg-light-secondary text-light-on-secondary hover:bg-bronze-80 rounded-xs font-label text-label-sm uppercase whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
              picture_as_pdf
            </span>
            <span>Export PDF</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadCsv}
            className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs bg-navy-20 border border-muted-bronze text-warm-ivory hover:text-white rounded-xs font-label text-label-sm uppercase whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
              table_view
            </span>
            <span>Download CSV</span>
          </button>
          <WorkspaceSwitcher
            currentScreen="project-reports"
            onNavigate={onNavigate}
            variant="dark"
          />
        </div>
      </header>

      <div className="no-print bg-light-surface-container-lowest border-b border-light-outline-variant px-gutter-md py-gutter-sm flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex flex-wrap items-center gap-gutter-sm">
          <select
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value as '30d' | '7d' | 'rev04')}
            aria-label="Date filter"
            className="px-gutter-sm py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-sm focus:outline-none"
          >
            <option value="30d">Date: Last 30 Days</option>
            <option value="7d">Date: Last 7 Days</option>
            <option value="rev04">Date: Since REV 04.0</option>
          </select>
          <select
            value={floorFilter}
            onChange={(e) => setFloorFilter(e.target.value as 'All' | 'Level 01' | 'Level 02')}
            aria-label="Floor filter"
            className="px-gutter-sm py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-sm focus:outline-none"
          >
            <option value="All">Floor: All Floors</option>
            <option value="Level 01">Floor: Level 01</option>
            <option value="Level 02">Floor: Level 02</option>
          </select>
          <select
            value={discFilter}
            onChange={(e) => setDiscFilter(e.target.value)}
            aria-label="Discipline filter"
            className="px-gutter-sm py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-sm focus:outline-none"
          >
            <option value="All">Discipline: All (6)</option>
            <option value="Architecture">Architecture</option>
            <option value="Structural">Structural</option>
            <option value="Electrical">Electrical</option>
            <option value="Plumbing">Plumbing</option>
            <option value="HVAC">HVAC</option>
            <option value="Interior Design">Interior Design</option>
          </select>
        </div>

        <div className="flex items-center gap-gutter-sm">
          {exportStatus && (
            <span className="font-mono text-mono-sm text-success">{exportStatus}</span>
          )}
          <span className="px-gutter-xs py-gutter-xs bg-ivory-95 border border-muted-bronze rounded-xs font-mono text-mono-sm text-bronze-40">
            DEMO SAMPLE DATA · REV 04.2
          </span>
        </div>
      </div>

      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12">
        <aside className="no-print lg:col-span-3 bg-light-surface-container-lowest border-b lg:border-b-0 lg:border-r border-light-outline-variant p-gutter-md flex flex-col gap-gutter-sm">
          <span className="font-label text-label-md uppercase text-light-outline">
            Report Sections (8)
          </span>
          <nav aria-label="Report Sections" className="flex flex-col gap-gutter-xs">
            {REPORT_SECTIONS.map((sec) => {
              const active = activeSection === sec.id;
              return (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => jumpToSection(sec.id)}
                  className={`w-full text-left px-gutter-sm py-gutter-xs rounded-xs font-body text-body-sm text-light-on-surface border cursor-pointer ${
                    active
                      ? 'bg-ivory-95 border-light-secondary'
                      : 'bg-light-surface-container-low border-light-outline-variant hover:border-light-secondary'
                  }`}
                >
                  {sec.label}
                </button>
              );
            })}
          </nav>
        </aside>

        <main className="lg:col-span-9 p-gutter-md md:p-gutter-lg bg-light-surface flex flex-col gap-gutter-lg">
          <section
            id="sec-summary"
            className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-lg flex flex-col gap-gutter-md"
          >
            <div className="flex flex-wrap items-start justify-between gap-gutter-sm border-b border-light-outline-variant pb-gutter-sm">
              <div>
                <span className="font-label text-label-sm uppercase text-bronze-40 block">
                  REPORT 01 · EXECUTIVE SUMMARY
                </span>
                <h1 className="font-headline text-headline-md text-light-on-surface">
                  Project Summary Report
                </h1>
              </div>
              <span className="font-mono text-mono-sm text-light-outline tabular-nums">
                GENERATED: DEC 13, 2026
              </span>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-gutter-sm">
              <div className="p-gutter-sm bg-light-surface-container-low border border-light-outline-variant rounded-xs">
                <span className="font-label text-label-sm uppercase text-light-outline block">
                  Overall Completion
                </span>
                <span className="font-mono text-title-lg text-light-on-surface tabular-nums">
                  68%
                </span>
              </div>
              <div className="p-gutter-sm bg-light-surface-container-low border border-light-outline-variant rounded-xs">
                <span className="font-label text-label-sm uppercase text-light-outline block">
                  Gross Area ({floorFilter === 'All' ? 'Demo' : floorFilter})
                </span>
                <span className="font-mono text-title-lg text-light-on-surface tabular-nums">
                  {areaDisplay}
                </span>
              </div>
              <div className="p-gutter-sm bg-light-surface-container-low border border-light-outline-variant rounded-xs">
                <span className="font-label text-label-sm uppercase text-light-outline block">
                  Open Clashes
                </span>
                <span className="font-mono text-title-lg text-error tabular-nums">4 Active</span>
              </div>
              <div className="p-gutter-sm bg-light-surface-container-low border border-light-outline-variant rounded-xs">
                <span className="font-label text-label-sm uppercase text-light-outline block">
                  Prelim. Estimate
                </span>
                <span className="font-mono text-title-lg text-bronze-40 tabular-nums">
                  {costDisplay}
                </span>
              </div>
            </div>
          </section>

          <section
            id="sec-engineering"
            className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-lg flex flex-col gap-gutter-md"
          >
            <div className="flex items-center justify-between border-b border-light-outline-variant pb-gutter-xs">
              <h2 className="font-headline text-headline-sm text-light-on-surface">
                2. Engineering Progress Report
              </h2>
              <span className="font-mono text-mono-sm text-bronze-40 tabular-nums">
                {visibleDisciplines.length} DISCIPLINES
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
              {visibleDisciplines.map((d) => (
                <div key={d.name}>
                  <div className="flex justify-between font-body text-body-sm mb-1">
                    <span>{d.lead}</span>
                    <span className="font-mono tabular-nums">{d.pct}%</span>
                  </div>
                  <div className="w-full h-2.5 bg-light-surface-container rounded-xs overflow-hidden">
                    <div className={`h-full ${d.bar} rounded-xs`} style={{ width: `${d.pct}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </section>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-gutter-md">
            <section
              id="sec-revisions"
              className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm"
            >
              <h2 className="font-headline text-title-lg text-light-on-surface">
                3. Design Revision Report
              </h2>
              <div className="w-full overflow-x-auto">
                <table className="w-full min-w-[380px] text-left border-collapse font-body text-body-sm">
                  <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                    <tr>
                      <th scope="col" className="px-gutter-xs py-gutter-xs font-label text-label-sm uppercase">
                        Version
                      </th>
                      <th scope="col" className="px-gutter-xs py-gutter-xs font-label text-label-sm uppercase">
                        Summary
                      </th>
                      <th scope="col" className="px-gutter-xs py-gutter-xs font-label text-label-sm uppercase">
                        Status
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-light-outline-variant">
                    <tr>
                      <td className="px-gutter-xs py-gutter-xs font-mono text-mono-sm">REV 04.2</td>
                      <td className="px-gutter-xs py-gutter-xs">Open kitchen &amp; 150 mm mullion</td>
                      <td className="px-gutter-xs py-gutter-xs font-mono text-mono-sm text-bronze-40">
                        In Review
                      </td>
                    </tr>
                    <tr>
                      <td className="px-gutter-xs py-gutter-xs font-mono text-mono-sm">REV 04.1</td>
                      <td className="px-gutter-xs py-gutter-xs">W18x50 girder camber update</td>
                      <td className="px-gutter-xs py-gutter-xs font-mono text-mono-sm text-success">
                        Approved
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </section>

            <section
              id="sec-clashes"
              className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm"
            >
              <h2 className="font-headline text-title-lg text-light-on-surface">
                4. Clash and Issue Report
              </h2>
              <div className="w-full overflow-x-auto">
                <table className="w-full min-w-[380px] text-left border-collapse font-body text-body-sm">
                  <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                    <tr>
                      <th scope="col" className="px-gutter-xs py-gutter-xs font-label text-label-sm uppercase">
                        ID
                      </th>
                      <th scope="col" className="px-gutter-xs py-gutter-xs font-label text-label-sm uppercase">
                        Issue
                      </th>
                      <th scope="col" className="px-gutter-xs py-gutter-xs font-label text-label-sm uppercase">
                        Severity
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-light-outline-variant">
                    <tr>
                      <td className="px-gutter-xs py-gutter-xs font-mono text-mono-sm">CL-104</td>
                      <td className="px-gutter-xs py-gutter-xs">Pipe intersects beam (Grid B-2)</td>
                      <td className="px-gutter-xs py-gutter-xs font-mono text-mono-sm text-error">
                        Critical
                      </td>
                    </tr>
                    <tr>
                      <td className="px-gutter-xs py-gutter-xs font-mono text-mono-sm">CL-105</td>
                      <td className="px-gutter-xs py-gutter-xs">Duct intersects shear pilaster</td>
                      <td className="px-gutter-xs py-gutter-xs font-mono text-mono-sm text-error">
                        Critical
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </section>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-gutter-md">
            <section
              id="sec-quantities"
              className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm"
            >
              <h2 className="font-headline text-title-lg text-light-on-surface">
                5. Quantity Estimation Report
              </h2>
              <div className="grid grid-cols-2 gap-gutter-sm font-body text-body-sm">
                <div className="p-gutter-sm bg-light-surface-container-low rounded-xs border border-light-outline-variant">
                  <span className="text-light-outline block">Concrete Volume</span>
                  <span className="font-mono text-mono-md tabular-nums">185 m³</span>
                </div>
                <div className="p-gutter-sm bg-light-surface-container-low rounded-xs border border-light-outline-variant">
                  <span className="text-light-outline block">Structural Steel</span>
                  <span className="font-mono text-mono-md tabular-nums">42.0 Tons</span>
                </div>
                <div className="p-gutter-sm bg-light-surface-container-low rounded-xs border border-light-outline-variant">
                  <span className="text-light-outline block">Wall Area</span>
                  <span className="font-mono text-mono-md tabular-nums">6,410 sq ft</span>
                </div>
                <div className="p-gutter-sm bg-light-surface-container-low rounded-xs border border-light-outline-variant">
                  <span className="text-light-outline block">Doors / Windows</span>
                  <span className="font-mono text-mono-md tabular-nums">18 / 24</span>
                </div>
              </div>
            </section>

            <section
              id="sec-cost"
              className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm"
            >
              <h2 className="font-headline text-title-lg text-light-on-surface">
                6. Material and Cost Report
              </h2>
              <div className="flex items-center gap-gutter-md">
                <svg
                  viewBox="0 0 100 100"
                  className="w-24 h-24 shrink-0"
                  role="img"
                  aria-label="Material Cost Breakdown Chart"
                >
                  <circle cx="50" cy="50" r="36" fill="none" stroke="#EAE4D8" strokeWidth="14" />
                  <circle
                    cx="50"
                    cy="50"
                    r="36"
                    fill="none"
                    stroke="#172A35"
                    strokeWidth="14"
                    strokeDasharray="100 226"
                    transform="rotate(-90 50 50)"
                  />
                  <circle
                    cx="50"
                    cy="50"
                    r="36"
                    fill="none"
                    stroke="#B18B60"
                    strokeWidth="14"
                    strokeDasharray="76 226"
                    strokeDashoffset="-100"
                    transform="rotate(-90 50 50)"
                  />
                  <text
                    x="50"
                    y="53"
                    textAnchor="middle"
                    className="fill-deep-navy font-mono text-[10px]"
                  >
                    $1.84M
                  </text>
                </svg>
                <div className="flex flex-col gap-gutter-xs font-body text-body-sm flex-1">
                  <div className="flex justify-between">
                    <span>Structure &amp; Envelope</span>
                    <span className="font-mono tabular-nums">$855,200</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Glazing &amp; Finishes</span>
                    <span className="font-mono tabular-nums">$497,300</span>
                  </div>
                  <div className="flex justify-between">
                    <span>MEP &amp; Systems</span>
                    <span className="font-mono tabular-nums">$490,000</span>
                  </div>
                </div>
              </div>
            </section>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-gutter-md">
            <section
              id="sec-team"
              className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm"
            >
              <h2 className="font-headline text-title-lg text-light-on-surface">
                7. Team Activity Report
              </h2>
              <ul className="flex flex-col divide-y divide-light-outline-variant font-body text-body-sm">
                <li className="py-gutter-xs flex justify-between">
                  <span>Elena Vance, AIA · 14 model commits</span>
                  <span className="font-mono text-mono-sm text-light-outline">18m ago</span>
                </li>
                <li className="py-gutter-xs flex justify-between">
                  <span>David Kim, PE · 8 structural reviews</span>
                  <span className="font-mono text-mono-sm text-light-outline">2h ago</span>
                </li>
                <li className="py-gutter-xs flex justify-between">
                  <span>Priya Nair, EE · 6 lighting updates</span>
                  <span className="font-mono text-mono-sm text-light-outline">Yesterday</span>
                </li>
              </ul>
            </section>

            <section
              id="sec-customer"
              className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm"
            >
              <h2 className="font-headline text-title-lg text-light-on-surface">
                8. Customer Approval Report
              </h2>
              <ul className="flex flex-col divide-y divide-light-outline-variant font-body text-body-sm">
                <li className="py-gutter-xs flex justify-between">
                  <span>Floor Plan Baseline (REV 04.1)</span>
                  <span className="font-mono text-mono-sm text-success">Approved</span>
                </li>
                <li className="py-gutter-xs flex justify-between">
                  <span>Open Kitchen Alternative (REV 04.2)</span>
                  <span className="font-mono text-mono-sm text-bronze-40">Pending Client</span>
                </li>
                <li className="py-gutter-xs flex justify-between">
                  <span>Travertine Finish Selection</span>
                  <span className="font-mono text-mono-sm text-success">Approved</span>
                </li>
              </ul>
            </section>
          </div>
        </main>
      </div>
    </div>
  );
}

// [src/screens/ComponentMarketplaceScreen.tsx]
interface ComponentMarketplaceScreenProps {
  onNavigate: (id: ScreenId) => void;
}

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

export function ComponentMarketplaceScreen({ onNavigate }: ComponentMarketplaceScreenProps) {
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

  function addToProject(id: string) {
    selectProduct(id);
    setProducts((prev) =>
      prev.map((p) => (p.id === id ? { ...p, addedToProject: true } : p)),
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface">
      <header className="bg-light-primary text-light-on-primary border-b border-navy-20 px-gutter-md py-gutter-sm flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex items-center gap-gutter-md">
          <BrandLogo onNavigate={onNavigate} variant="dark" />
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <span className="font-body text-title-sm text-white">
              Component &amp; Material Marketplace
            </span>
            <span className="font-mono text-mono-sm text-bronze-80 tabular-nums">
              ARCHITECTURAL SPEC CATALOGUE · LOD 350
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-sm">
          <button
            type="button"
            onClick={() => setScope('saved')}
            className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs bg-navy-20 border border-navy-20 text-warm-ivory hover:text-white rounded-xs font-label text-label-sm uppercase whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
              inventory_2
            </span>
            <span>Project Library</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('clash-studio')}
            className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs bg-light-secondary text-light-on-secondary rounded-xs font-label text-label-sm uppercase whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
              view_in_ar
            </span>
            <span>3D Workspace</span>
          </button>
          <WorkspaceSwitcher currentScreen="marketplace" onNavigate={onNavigate} variant="dark" />
        </div>
      </header>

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

        <main className="lg:col-span-5 xl:col-span-6 p-gutter-md bg-light-surface flex flex-col gap-gutter-md">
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
                    <SafeImage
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
                        addToProject(p.id);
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
        </main>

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
            <SafeImage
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
            onClick={() => addToProject(activeProduct.id)}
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
              {activeProduct.addedToProject ? 'Added to REV 04.2' : 'Add to Project (REV 04.2)'}
            </span>
          </button>
        </aside>
      </div>
    </div>
  );
}

// [src/screens/CustomerPortalScreen.tsx]
interface CustomerPortalScreenProps {
  onNavigate: (id: ScreenId) => void;
}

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

export function CustomerPortalScreen({ onNavigate }: CustomerPortalScreenProps) {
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
    <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface">
      <header className="bg-light-surface-container-lowest border-b border-light-outline-variant px-gutter-lg py-gutter-md flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex items-center gap-gutter-md">
          <BrandLogo onNavigate={onNavigate} variant="light" />
          <span className="font-headline text-title-lg text-light-on-surface">
            Sonoran Ridge Residence
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-md">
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
                    ? 'text-light-primary border-b-2 border-light-secondary'
                    : 'text-light-outline hover:text-light-on-surface'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>
          <WorkspaceSwitcher
            currentScreen="customer-portal"
            onNavigate={onNavigate}
            variant="light"
          />
        </div>
      </header>

      <section id="overview" className="relative bg-deep-navy">
        <SafeImage
          src={IMAGES.heroResidenceTwilight}
          alt="Sonoran Ridge Residence Twilight View"
          className="w-full h-80 md:h-96 object-cover opacity-85 block"
        />
        <div className="bg-deep-navy px-gutter-lg py-gutter-lg border-t border-navy-20">
          <div className="max-w-[1280px] mx-auto grid grid-cols-1 md:grid-cols-12 gap-gutter-md items-center">
            <div className="md:col-span-6">
              <span className="font-label text-label-sm uppercase text-bronze-80 block mb-1">
                CLIENT DESIGN PORTAL
              </span>
              <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-white text-balance">
                Welcome back, Marcus &amp; Claire
              </h1>
              <p className="font-body text-body-md text-warm-ivory text-pretty">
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
                  {approved ? 'REV 04.2 Approved' : 'REV 04.2 Ready'}
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <main className="max-w-[1280px] w-full mx-auto px-gutter-lg py-gutter-xl flex flex-col gap-gutter-xl">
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
              </div>
            </div>
            <SafeImage
              src={IMAGES.bim3dCutaway}
              alt="Interactive 3D Residence View"
              className="w-full h-80 object-cover block"
            />
            <div className="px-gutter-md py-gutter-sm bg-light-surface-container-low border-t border-light-outline-variant flex items-center justify-between font-body text-body-sm text-light-outline">
              <span>{floorInfo.caption}</span>
              <span className="font-mono text-mono-sm text-bronze-40 tabular-nums">
                4,820 SQ FT TOTAL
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
              <SafeImage
                src={IMAGES.portfolioInterior}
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
              <SafeImage
                src={IMAGES.heroVillaSunset}
                alt="Updated Open Kitchen Design REV 04.2"
                className="w-full h-56 object-cover block"
              />
              <div className="p-gutter-md bg-ivory-95">
                <span className="font-mono text-mono-sm text-bronze-40 block">
                  UPDATED DESIGN · REV 04.2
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
                  onClick={() => setDocNotice('Opened Floor Plans REV 04.2')}
                  className="py-gutter-xs flex items-center justify-between hover:text-bronze-40 cursor-pointer text-left"
                >
                  <span>Floor Plans — REV 04.2.pdf</span>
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
              <SafeImage
                src={IMAGES.avatarElena}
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
      </main>
    </div>
  );
}

// [src/screens/CampusEditionScreen.tsx]
interface CampusEditionScreenProps {
  onNavigate: (id: ScreenId) => void;
}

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
    img: IMAGES.bim3dCutaway,
    submitted: false,
  },
  {
    id: 'G2',
    tag: 'CVE 312 · TEAM BETA',
    title: 'Hybrid Steel-Timber Span',
    authors: 'Noah Alvarez, Hannah Chen · REV 02.4',
    img: IMAGES.portfolioPavilion,
    submitted: false,
  },
  {
    id: 'G3',
    tag: 'ARC 204 · TEAM GAMMA',
    title: 'Two-Storey Studio Residence',
    authors: 'Aiden Brooks, Sofia Rossi · REV 01.8',
    img: IMAGES.hero3dModel,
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

export function CampusEditionScreen({ onNavigate }: CampusEditionScreenProps) {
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
        img: IMAGES.hero3dModel,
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
    <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface">
      <header className="bg-light-primary text-light-on-primary border-b border-navy-20 px-gutter-md py-gutter-sm flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex items-center gap-gutter-md">
          <BrandLogo onNavigate={onNavigate} variant="dark" />
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <span className="font-body text-title-sm text-white">Campus Edition</span>
            <span className="font-mono text-mono-sm text-bronze-80">
              SCHOOL OF ARCHITECTURE &amp; CIVIL ENG · FALL 2026
            </span>
          </div>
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
          <WorkspaceSwitcher currentScreen="campus" onNavigate={onNavigate} variant="dark" />
        </div>
      </header>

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

      <main className="flex-1 p-gutter-md md:p-gutter-lg max-w-[1440px] w-full mx-auto flex flex-col gap-gutter-lg">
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
                  <SafeImage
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
                    onClick={() => onNavigate('clash-studio')}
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
      </main>
    </div>
  );
}

// [src/screens/EnterpriseAdminScreen.tsx]
interface EnterpriseAdminScreenProps {
  onNavigate: (id: ScreenId) => void;
}

interface AdminUser {
  name: string;
  email: string;
  role: string;
  mfa: string;
  status: 'Active' | 'Suspended';
}

const INITIAL_USERS: AdminUser[] = [
  {
    name: 'Elena Vance, AIA',
    email: 'elena@vance-arch.example',
    role: 'Principal Architect',
    mfa: 'Hardware Key',
    status: 'Active',
  },
  {
    name: 'David Kim, PE',
    email: 'david@vance-arch.example',
    role: 'Discipline Engineer',
    mfa: 'Authenticator',
    status: 'Active',
  },
  {
    name: 'Priya Nair, EE',
    email: 'priya@vance-arch.example',
    role: 'Discipline Engineer',
    mfa: 'Authenticator',
    status: 'Active',
  },
  {
    name: 'Sofia Laurent',
    email: 'sofia@vance-arch.example',
    role: 'BIM Reviewer',
    mfa: 'Pending',
    status: 'Active',
  },
];

const AUDIT_LOGS = [
  {
    ts: 'Dec 13, 18:42',
    actor: 'Elena Vance, AIA',
    action: 'Updated Customer Portal link policy',
    resource: 'Sonoran Ridge · REV 04.2',
    status: 'Verified',
  },
  {
    ts: 'Dec 13, 16:15',
    actor: 'David Kim, PE',
    action: 'Verified SAML 2.0 SSO certificate rotation',
    resource: 'Tenant Security',
    status: 'Verified',
  },
  {
    ts: 'Dec 12, 11:04',
    actor: 'Priya Nair, EE',
    action: 'Connected Revit 2027 MCP Bridge',
    resource: 'Integration Bus',
    status: 'Verified',
  },
];

export function EnterpriseAdminScreen({ onNavigate }: EnterpriseAdminScreenProps) {
  const [users, setUsers] = useState<AdminUser[]>(INITIAL_USERS);
  const [userSearch, setUserSearch] = useState('');
  const [auditExported, setAuditExported] = useState(false);

  const q = userSearch.trim().toLowerCase();
  const visibleUsers = users.filter(
    (u) => !q || u.name.toLowerCase().includes(q) || u.role.toLowerCase().includes(q),
  );

  function toggleUserAccess(email: string) {
    setUsers((prev) =>
      prev.map((u) =>
        u.email === email
          ? { ...u, status: u.status === 'Active' ? 'Suspended' : 'Active' }
          : u,
      ),
    );
  }

  function handleExportAudit() {
    const csv = [
      'Timestamp,Actor,Action,Resource,Status',
      ...AUDIT_LOGS.map(
        (l) => `"${l.ts}","${l.actor}","${l.action}","${l.resource}",${l.status}`,
      ),
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'buildos_enterprise_audit_log.csv';
    a.click();
    URL.revokeObjectURL(url);
    setAuditExported(true);
  }

  return (
    <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface">
      <header className="bg-light-primary text-light-on-primary border-b border-navy-20 px-gutter-md py-gutter-sm flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex items-center gap-gutter-md">
          <BrandLogo onNavigate={onNavigate} variant="dark" />
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <span className="font-body text-title-sm text-white">Enterprise Administration</span>
            <span className="font-mono text-mono-sm text-bronze-80">
              VANCE &amp; ASSOCIATES AEC · TENANT CONSOLE
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-sm">
          <button
            type="button"
            onClick={() => onNavigate('org-settings')}
            className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs bg-navy-20 border border-navy-20 text-warm-ivory hover:text-white rounded-xs font-label text-label-sm uppercase whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
              settings
            </span>
            <span>Org Settings</span>
          </button>
          <button
            type="button"
            onClick={handleExportAudit}
            className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs bg-light-secondary text-light-on-secondary hover:bg-bronze-80 rounded-xs font-label text-label-sm uppercase whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
              download
            </span>
            <span>{auditExported ? 'Audit Log Ready' : 'Export Audit Log'}</span>
          </button>
          <WorkspaceSwitcher
            currentScreen="enterprise-admin"
            onNavigate={onNavigate}
            variant="dark"
          />
        </div>
      </header>

      <main className="flex-1 p-gutter-md md:p-gutter-lg max-w-[1440px] w-full mx-auto flex flex-col gap-gutter-lg">
        <section className="flex flex-col gap-gutter-sm">
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
            <div>
              <span className="font-label text-label-sm uppercase text-bronze-40 block">
                ORGANIZATION OVERVIEW
              </span>
              <h1 className="font-headline text-headline-md text-light-on-surface">
                Enterprise Governance &amp; Telemetry
              </h1>
            </div>
            <span className="px-gutter-sm py-gutter-xs bg-light-surface-container-lowest border border-light-outline-variant rounded-xs font-mono text-mono-sm text-success">
              ALL SYSTEMS OPERATIONAL · 99.98%
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-gutter-md">
            <div className="p-gutter-md bg-light-surface-container-lowest border border-light-outline-variant rounded-xs flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm uppercase text-light-outline">
                Total Users
              </span>
              <span className="font-mono text-headline-sm text-light-on-surface tabular-nums">
                148
              </span>
              <span className="font-mono text-mono-sm text-success tabular-nums">
                134 Active · 14 Pending
              </span>
            </div>
            <div className="p-gutter-md bg-light-surface-container-lowest border border-light-outline-variant rounded-xs flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm uppercase text-light-outline">
                Active Projects
              </span>
              <span className="font-mono text-headline-sm text-light-on-surface tabular-nums">
                24
              </span>
              <span className="font-mono text-mono-sm text-bronze-40 tabular-nums">
                18 Residential · 6 Commercial
              </span>
            </div>
            <div className="p-gutter-md bg-light-surface-container-lowest border border-light-outline-variant rounded-xs flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm uppercase text-light-outline">
                Storage Usage
              </span>
              <span className="font-mono text-headline-sm text-light-on-surface tabular-nums">
                2.4 TB <span className="text-body-sm text-light-outline">/ 5.0 TB</span>
              </span>
              <span className="font-mono text-mono-sm text-light-outline tabular-nums">
                48% Enterprise Pool
              </span>
            </div>
            <div className="p-gutter-md bg-light-surface-container-lowest border border-light-outline-variant rounded-xs flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm uppercase text-light-outline">
                Project Activity
              </span>
              <span className="font-mono text-headline-sm text-light-on-surface tabular-nums">
                1,284
              </span>
              <span className="font-mono text-mono-sm text-success tabular-nums">
                +14% Commits (7 Days)
              </span>
            </div>
          </div>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-md">
          <section className="lg:col-span-5 bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col justify-between gap-gutter-md">
            <div className="flex items-center justify-between border-b border-light-outline-variant pb-gutter-xs">
              <h2 className="font-headline text-title-lg text-light-on-surface">
                Storage Usage Breakdown
              </h2>
              <span className="font-mono text-mono-sm text-bronze-40 tabular-nums">
                2.40 TB USED
              </span>
            </div>
            <div className="flex flex-col gap-gutter-sm">
              <div>
                <div className="flex justify-between font-body text-body-sm mb-1">
                  <span>3D Canonical BIM Models</span>
                  <span className="font-mono tabular-nums">1.38 TB (58%)</span>
                </div>
                <div className="w-full h-2.5 bg-light-surface-container rounded-xs">
                  <div className="h-full bg-light-primary rounded-xs" style={{ width: '58%' }} />
                </div>
              </div>
              <div>
                <div className="flex justify-between font-body text-body-sm mb-1">
                  <span>Imported CAD &amp; PDF Sheets</span>
                  <span className="font-mono tabular-nums">0.62 TB (26%)</span>
                </div>
                <div className="w-full h-2.5 bg-light-surface-container rounded-xs">
                  <div className="h-full bg-light-secondary rounded-xs" style={{ width: '26%' }} />
                </div>
              </div>
              <div>
                <div className="flex justify-between font-body text-body-sm mb-1">
                  <span>Version Snapshots &amp; Renders</span>
                  <span className="font-mono tabular-nums">0.40 TB (16%)</span>
                </div>
                <div className="w-full h-2.5 bg-light-surface-container rounded-xs">
                  <div className="h-full bg-bronze-40 rounded-xs" style={{ width: '16%' }} />
                </div>
              </div>
            </div>
          </section>

          <section className="lg:col-span-7 bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col justify-between gap-gutter-sm">
            <div className="flex items-center justify-between border-b border-light-outline-variant pb-gutter-xs">
              <h2 className="font-headline text-title-lg text-light-on-surface">
                Project Activity (7-Day Commits &amp; Clash Runs)
              </h2>
              <span className="font-mono text-mono-sm text-light-outline tabular-nums">
                PEAK: 242 / DAY
              </span>
            </div>
            <svg
              viewBox="0 0 420 110"
              className="w-full h-32"
              role="img"
              aria-label="7-Day Project Activity Bar Chart"
            >
              <line x1="20" y1="90" x2="400" y2="90" stroke="#C7C7C3" strokeWidth="1" />
              <rect x="35" y="42" width="30" height="48" fill="#172A35" />
              <rect x="88" y="28" width="30" height="62" fill="#172A35" />
              <rect x="141" y="18" width="30" height="72" fill="#B18B60" />
              <rect x="194" y="34" width="30" height="56" fill="#172A35" />
              <rect x="247" y="22" width="30" height="68" fill="#172A35" />
              <rect x="300" y="56" width="30" height="34" fill="#785832" />
              <rect x="353" y="64" width="30" height="26" fill="#785832" />
              <text x="50" y="104" textAnchor="middle" className="fill-light-outline font-mono text-[9px]">MON</text>
              <text x="103" y="104" textAnchor="middle" className="fill-light-outline font-mono text-[9px]">TUE</text>
              <text x="156" y="104" textAnchor="middle" className="fill-light-outline font-mono text-[9px]">WED</text>
              <text x="209" y="104" textAnchor="middle" className="fill-light-outline font-mono text-[9px]">THU</text>
              <text x="262" y="104" textAnchor="middle" className="fill-light-outline font-mono text-[9px]">FRI</text>
              <text x="315" y="104" textAnchor="middle" className="fill-light-outline font-mono text-[9px]">SAT</text>
              <text x="368" y="104" textAnchor="middle" className="fill-light-outline font-mono text-[9px]">SUN</text>
            </svg>
          </section>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-gutter-md">
          <section className="xl:col-span-8 bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm">
            <div className="flex flex-wrap items-center justify-between gap-gutter-sm border-b border-light-outline-variant pb-gutter-xs">
              <h2 className="font-headline text-title-lg text-light-on-surface">
                User Access Management
              </h2>
              <input
                type="text"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Filter users..."
                aria-label="Filter users"
                className="px-gutter-sm py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-sm focus:outline-none focus:border-light-primary"
              />
            </div>

            <div className="w-full overflow-x-auto">
              <table className="w-full min-w-[620px] text-left border-collapse font-body text-body-sm">
                <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                  <tr>
                    <th scope="col" className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase">
                      User
                    </th>
                    <th scope="col" className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase">
                      Role
                    </th>
                    <th scope="col" className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase">
                      MFA
                    </th>
                    <th scope="col" className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase">
                      Status
                    </th>
                    <th
                      scope="col"
                      className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase text-right"
                    >
                      Access
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant">
                  {visibleUsers.map((u) => {
                    const isAct = u.status === 'Active';
                    return (
                      <tr key={u.email}>
                        <td className="px-gutter-sm py-gutter-xs">
                          <span className="block">{u.name}</span>
                          <span className="font-mono text-mono-sm text-light-outline">
                            {u.email}
                          </span>
                        </td>
                        <td className="px-gutter-sm py-gutter-xs">{u.role}</td>
                        <td className="px-gutter-sm py-gutter-xs font-mono text-mono-sm">
                          {u.mfa}
                        </td>
                        <td className="px-gutter-sm py-gutter-xs">
                          <span
                            className={`px-gutter-xs rounded-xs font-label text-label-sm uppercase ${
                              isAct ? 'bg-success text-on-success' : 'bg-error text-on-error'
                            }`}
                          >
                            {u.status}
                          </span>
                        </td>
                        <td className="px-gutter-sm py-gutter-xs text-right">
                          <button
                            type="button"
                            onClick={() => toggleUserAccess(u.email)}
                            className="px-gutter-xs py-gutter-xs border border-light-outline-variant hover:border-light-secondary rounded-xs font-label text-label-sm uppercase cursor-pointer"
                          >
                            {isAct ? 'Suspend' : 'Restore'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          <section className="xl:col-span-4 bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm">
            <div className="flex items-center justify-between border-b border-light-outline-variant pb-gutter-xs">
              <h2 className="font-headline text-title-lg text-light-on-surface">Role Management</h2>
              <span className="font-mono text-mono-sm text-bronze-40 tabular-nums">148 SEATS</span>
            </div>
            <div className="flex flex-col divide-y divide-light-outline-variant font-body text-body-sm">
              <div className="py-gutter-xs flex justify-between">
                <span>Enterprise Administrator</span>
                <span className="font-mono text-mono-sm tabular-nums">4 Seats</span>
              </div>
              <div className="py-gutter-xs flex justify-between">
                <span>Principal Architect</span>
                <span className="font-mono text-mono-sm tabular-nums">28 Seats</span>
              </div>
              <div className="py-gutter-xs flex justify-between">
                <span>Discipline Engineer</span>
                <span className="font-mono text-mono-sm tabular-nums">64 Seats</span>
              </div>
              <div className="py-gutter-xs flex justify-between">
                <span>BIM Reviewer</span>
                <span className="font-mono text-mono-sm tabular-nums">22 Seats</span>
              </div>
              <div className="py-gutter-xs flex justify-between">
                <span>Client / Customer</span>
                <span className="font-mono text-mono-sm tabular-nums">30 Seats</span>
              </div>
            </div>
          </section>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-md">
          <section className="lg:col-span-6 bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm">
            <h2 className="font-headline text-title-lg text-light-on-surface">Security Settings</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm font-body text-body-sm">
              <div className="p-gutter-sm bg-light-surface-container-low border border-light-outline-variant rounded-xs flex items-center justify-between">
                <span>SAML 2.0 Single Sign-On</span>
                <span className="px-gutter-xs bg-success text-on-success rounded-xs font-label text-label-sm uppercase">
                  Enabled
                </span>
              </div>
              <div className="p-gutter-sm bg-light-surface-container-low border border-light-outline-variant rounded-xs flex items-center justify-between">
                <span>Hardware 2FA Policy</span>
                <span className="px-gutter-xs bg-success text-on-success rounded-xs font-label text-label-sm uppercase">
                  Enforced
                </span>
              </div>
              <div className="p-gutter-sm bg-light-surface-container-low border border-light-outline-variant rounded-xs flex items-center justify-between">
                <span>Session Timeout</span>
                <span className="font-mono text-mono-sm text-light-on-surface">8 Hours</span>
              </div>
              <div className="p-gutter-sm bg-light-surface-container-low border border-light-outline-variant rounded-xs flex items-center justify-between">
                <span>Corporate IP Allowlist</span>
                <span className="font-mono text-mono-sm text-bronze-40">4 Subnets</span>
              </div>
            </div>
          </section>

          <section className="lg:col-span-6 bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm">
            <h2 className="font-headline text-title-lg text-light-on-surface">
              Integration Settings
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm font-body text-body-sm">
              <div className="p-gutter-sm bg-light-surface-container-low border border-light-outline-variant rounded-xs flex items-center justify-between">
                <span>Revit 2027 MCP Bridge</span>
                <span className="px-gutter-xs bg-success text-on-success rounded-xs font-label text-label-sm uppercase">
                  Connected
                </span>
              </div>
              <div className="p-gutter-sm bg-light-surface-container-low border border-light-outline-variant rounded-xs flex items-center justify-between">
                <span>Microsoft Entra ID</span>
                <span className="px-gutter-xs bg-success text-on-success rounded-xs font-label text-label-sm uppercase">
                  Synced
                </span>
              </div>
              <div className="p-gutter-sm bg-light-surface-container-low border border-light-outline-variant rounded-xs flex items-center justify-between">
                <span>Procore Field Sync</span>
                <span className="px-gutter-xs bg-success text-on-success rounded-xs font-label text-label-sm uppercase">
                  Connected
                </span>
              </div>
              <div className="p-gutter-sm bg-light-surface-container-low border border-light-outline-variant rounded-xs flex items-center justify-between">
                <span>IFC4 Cloud Archive</span>
                <span className="px-gutter-xs bg-ivory-95 border border-muted-bronze text-bronze-40 rounded-xs font-label text-label-sm uppercase">
                  Standby
                </span>
              </div>
            </div>
          </section>
        </div>

        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm">
          <div className="flex items-center justify-between border-b border-light-outline-variant pb-gutter-xs">
            <h2 className="font-headline text-title-lg text-light-on-surface">
              Organization Audit Logs
            </h2>
            <span className="font-mono text-mono-sm text-light-outline">
              IMMUTABLE LEDGER · RETENTION 365D
            </span>
          </div>
          <div className="w-full overflow-x-auto">
            <table className="w-full min-w-[680px] text-left border-collapse font-body text-body-sm">
              <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                <tr>
                  <th scope="col" className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase">
                    Timestamp
                  </th>
                  <th scope="col" className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase">
                    Actor
                  </th>
                  <th scope="col" className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase">
                    Action
                  </th>
                  <th scope="col" className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase">
                    Resource
                  </th>
                  <th scope="col" className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant">
                {AUDIT_LOGS.map((log, idx) => (
                  <tr key={idx}>
                    <td className="px-gutter-sm py-gutter-xs font-mono text-mono-sm tabular-nums">
                      {log.ts}
                    </td>
                    <td className="px-gutter-sm py-gutter-xs">{log.actor}</td>
                    <td className="px-gutter-sm py-gutter-xs">{log.action}</td>
                    <td className="px-gutter-sm py-gutter-xs font-mono text-mono-sm">
                      {log.resource}
                    </td>
                    <td className="px-gutter-sm py-gutter-xs font-mono text-mono-sm text-success">
                      {log.status}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  );
}

// [src/screens/OrgSettingsScreen.tsx]
interface OrgSettingsScreenProps {
  onNavigate: (id: ScreenId) => void;
}

interface TeamMember {
  name: string;
  avatar: string;
  role: string;
  disc: string;
  status: string;
}

interface RolePerm {
  role: string;
  editModel: boolean;
  clashReview: boolean;
  approveRevs: boolean;
  costReports: boolean;
  orgAdmin: boolean;
}

const INITIAL_MEMBERS: TeamMember[] = [
  {
    name: 'Elena Vance, AIA',
    avatar: IMAGES.avatarElena,
    role: 'Project Administrator',
    disc: 'Architecture',
    status: 'Active',
  },
  {
    name: 'David Kim, PE',
    avatar: IMAGES.avatarDavid,
    role: 'Engineer',
    disc: 'Structural',
    status: 'Active',
  },
  {
    name: 'Priya Nair, EE',
    avatar: IMAGES.avatarPriya,
    role: 'Engineer',
    disc: 'Electrical',
    status: 'Active',
  },
  {
    name: 'Sofia Laurent',
    avatar: IMAGES.avatarSofia,
    role: 'Architect',
    disc: 'Interior Design',
    status: 'Active',
  },
];

const INITIAL_ROLES: RolePerm[] = [
  { role: 'Project Administrator', editModel: true, clashReview: true, approveRevs: true, costReports: true, orgAdmin: true },
  { role: 'Architect', editModel: true, clashReview: true, approveRevs: true, costReports: true, orgAdmin: false },
  { role: 'Engineer', editModel: true, clashReview: true, approveRevs: true, costReports: false, orgAdmin: false },
  { role: 'Reviewer', editModel: false, clashReview: true, approveRevs: true, costReports: true, orgAdmin: false },
  { role: 'Customer', editModel: false, clashReview: false, approveRevs: true, costReports: false, orgAdmin: false },
  { role: 'Viewer', editModel: false, clashReview: false, approveRevs: false, costReports: false, orgAdmin: false },
];

const ADMIN_SECTIONS = [
  { id: 'sec-profile', label: 'Organization Profile', icon: 'apartment' },
  { id: 'sec-members', label: 'Team Members', icon: 'group' },
  { id: 'sec-roles', label: 'Roles and Permissions', icon: 'admin_panel_settings' },
  { id: 'sec-invites', label: 'Invitations', icon: 'mail' },
  { id: 'sec-prefs', label: 'Workspace Preferences', icon: 'tune' },
  { id: 'sec-security', label: 'Security', icon: 'shield' },
  { id: 'sec-logs', label: 'Activity Logs', icon: 'receipt_long' },
];

export function OrgSettingsScreen({ onNavigate }: OrgSettingsScreenProps) {
  const [activeNav, setActiveNav] = useState('sec-profile');
  const [savedNotice, setSavedNotice] = useState(false);
  const [logoVariant, setLogoVariant] = useState<'navy' | 'bronze'>('navy');
  const [orgName, setOrgName] = useState('Vance & Associates Architecture');
  const [orgIndustry, setOrgIndustry] = useState('Architecture, Engineering & Construction');
  const [orgDesc, setOrgDesc] = useState(
    'Multidisciplinary residential and boutique commercial architecture practice operating on unified BIM.',
  );
  const [orgEmail, setOrgEmail] = useState('studio@vance-arch.example');
  const [orgPhone, setOrgPhone] = useState('+1 (480) 555-0194 · Scottsdale, AZ');

  const [members, setMembers] = useState<TeamMember[]>(INITIAL_MEMBERS);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('Architect');
  const [invites, setInvites] = useState([
    { email: 'marcus.chen@mep.example', meta: 'Engineer · Sent Dec 12' },
    { email: 'claire.bennett@client.example', meta: 'Customer · Sent Dec 13' },
  ]);
  const [roleMatrix, setRoleMatrix] = useState<RolePerm[]>(INITIAL_ROLES);
  const [units, setUnits] = useState('Dual (ft-in / mm)');
  const [autoSnap, setAutoSnap] = useState('Every 15 Minutes');
  const [linkRevoked, setLinkRevoked] = useState(false);
  const [logs, setLogs] = useState([
    { text: 'Elena Vance updated Customer Portal permissions', time: '14m ago' },
    { text: 'David Kim verified SSO & 2FA enforcement', time: '3h ago' },
    { text: 'Sofia Laurent exported REV 04.2 PDF package', time: 'Yesterday' },
  ]);

  function jumpTo(id: string) {
    setActiveNav(id);
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function handleSaveSettings() {
    setSavedNotice(true);
    setLogs((prev) => [
      { text: 'Organization profile and workspace settings saved', time: 'Just now' },
      ...prev,
    ]);
  }

  function handleInvite(e: FormEvent) {
    e.preventDefault();
    const em = inviteEmail.trim();
    if (!em) return;
    setInvites((prev) => [{ email: em, meta: `${inviteRole} · Sent just now` }, ...prev]);
    setInviteEmail('');
  }

  function togglePerm(roleName: string, field: keyof Omit<RolePerm, 'role'>) {
    setRoleMatrix((prev) =>
      prev.map((r) => (r.role === roleName ? { ...r, [field]: !r[field] } : r)),
    );
    setSavedNotice(false);
  }

  return (
    <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface">
      <header className="bg-light-primary text-light-on-primary border-b border-navy-20 px-gutter-md py-gutter-sm flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex items-center gap-gutter-md">
          <BrandLogo onNavigate={onNavigate} variant="dark" />
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <span className="font-body text-title-sm text-white">
              Team &amp; Organization Settings
            </span>
            <span className="font-mono text-mono-sm text-bronze-80">
              VANCE &amp; ASSOCIATES · ENTERPRISE
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-sm">
          <button
            type="button"
            onClick={() => onNavigate('engineering')}
            className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs bg-navy-20 border border-navy-20 text-warm-ivory hover:text-white rounded-xs font-label text-label-sm uppercase whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
              arrow_back
            </span>
            <span>Dashboard</span>
          </button>
          <button
            type="button"
            onClick={handleSaveSettings}
            className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs bg-light-secondary text-light-on-secondary hover:bg-bronze-80 rounded-xs font-label text-label-sm uppercase whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
              save
            </span>
            <span>{savedNotice ? 'Saved' : 'Save Settings'}</span>
          </button>
          <WorkspaceSwitcher currentScreen="org-settings" onNavigate={onNavigate} variant="dark" />
        </div>
      </header>

      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12">
        <aside className="lg:col-span-3 bg-light-surface-container-lowest border-b lg:border-b-0 lg:border-r border-light-outline-variant p-gutter-md flex flex-col gap-gutter-sm">
          <span className="font-label text-label-md uppercase text-light-outline">
            Administration
          </span>
          <nav aria-label="Organization Settings Navigation" className="flex flex-col gap-gutter-xs">
            {ADMIN_SECTIONS.map((sec) => {
              const active = activeNav === sec.id;
              return (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => jumpTo(sec.id)}
                  className={`w-full text-left px-gutter-sm py-gutter-xs rounded-xs inline-flex items-center gap-gutter-sm font-body text-body-sm text-light-on-surface border cursor-pointer ${
                    active
                      ? 'bg-ivory-95 border-light-secondary'
                      : 'bg-light-surface-container-low border-light-outline-variant hover:border-light-secondary'
                  }`}
                >
                  <span
                    className={`material-symbols-outlined text-[16px] ${
                      active ? 'text-bronze-40' : 'text-light-outline'
                    }`}
                    aria-hidden="true"
                  >
                    {sec.icon}
                  </span>
                  <span>{sec.label}</span>
                </button>
              );
            })}
          </nav>
        </aside>

        <main className="lg:col-span-9 p-gutter-md md:p-gutter-lg bg-light-surface flex flex-col gap-gutter-lg">
          <section
            id="sec-profile"
            className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-md"
          >
            <div className="flex flex-wrap items-center justify-between gap-gutter-sm border-b border-light-outline-variant pb-gutter-sm">
              <div>
                <span className="font-label text-label-sm uppercase text-bronze-40 block">
                  ORGANIZATION
                </span>
                <h1 className="font-headline text-headline-sm text-light-on-surface">
                  Organization Profile
                </h1>
              </div>
              <div className="flex items-center gap-gutter-sm">
                <div
                  className={`w-10 h-10 border border-muted-bronze rounded-xs flex items-center justify-center ${
                    logoVariant === 'navy' ? 'bg-light-primary' : 'bg-bronze-30'
                  }`}
                >
                  <span className="font-display text-title-md text-bronze-80">VA</span>
                </div>
                <button
                  type="button"
                  onClick={() => setLogoVariant((v) => (v === 'navy' ? 'bronze' : 'navy'))}
                  className="px-gutter-sm py-gutter-xs bg-light-surface-container-low border border-light-outline-variant hover:border-light-secondary rounded-xs font-label text-label-sm uppercase cursor-pointer"
                >
                  Update Logo
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
              <div>
                <label
                  htmlFor="org-name"
                  className="font-label text-label-sm uppercase text-light-outline block mb-1"
                >
                  Organization Name
                </label>
                <input
                  id="org-name"
                  type="text"
                  value={orgName}
                  onChange={(e) => {
                    setOrgName(e.target.value);
                    setSavedNotice(false);
                  }}
                  className="w-full px-gutter-sm py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-sm focus:outline-none focus:border-light-primary"
                />
              </div>
              <div>
                <label
                  htmlFor="org-industry"
                  className="font-label text-label-sm uppercase text-light-outline block mb-1"
                >
                  Industry
                </label>
                <input
                  id="org-industry"
                  type="text"
                  value={orgIndustry}
                  onChange={(e) => {
                    setOrgIndustry(e.target.value);
                    setSavedNotice(false);
                  }}
                  className="w-full px-gutter-sm py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-sm focus:outline-none focus:border-light-primary"
                />
              </div>
              <div className="md:col-span-2">
                <label
                  htmlFor="org-desc"
                  className="font-label text-label-sm uppercase text-light-outline block mb-1"
                >
                  Description
                </label>
                <input
                  id="org-desc"
                  type="text"
                  value={orgDesc}
                  onChange={(e) => {
                    setOrgDesc(e.target.value);
                    setSavedNotice(false);
                  }}
                  className="w-full px-gutter-sm py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-sm focus:outline-none focus:border-light-primary"
                />
              </div>
              <div>
                <label
                  htmlFor="org-email"
                  className="font-label text-label-sm uppercase text-light-outline block mb-1"
                >
                  Contact Email
                </label>
                <input
                  id="org-email"
                  type="email"
                  value={orgEmail}
                  onChange={(e) => {
                    setOrgEmail(e.target.value);
                    setSavedNotice(false);
                  }}
                  className="w-full px-gutter-sm py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-mono text-mono-sm focus:outline-none focus:border-light-primary"
                />
              </div>
              <div>
                <label
                  htmlFor="org-phone"
                  className="font-label text-label-sm uppercase text-light-outline block mb-1"
                >
                  Contact Phone &amp; Office
                </label>
                <input
                  id="org-phone"
                  type="text"
                  value={orgPhone}
                  onChange={(e) => {
                    setOrgPhone(e.target.value);
                    setSavedNotice(false);
                  }}
                  className="w-full px-gutter-sm py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-mono text-mono-sm focus:outline-none focus:border-light-primary"
                />
              </div>
            </div>
          </section>

          <section
            id="sec-members"
            className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-md"
          >
            <div className="flex flex-wrap items-center justify-between gap-gutter-sm border-b border-light-outline-variant pb-gutter-sm">
              <h2 className="font-headline text-title-lg text-light-on-surface">Team Members</h2>
              <form onSubmit={handleInvite} className="flex flex-wrap items-center gap-gutter-xs">
                <input
                  type="email"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="colleague@studio.example"
                  aria-label="Colleague email"
                  className="px-gutter-sm py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-sm focus:outline-none focus:border-light-primary"
                />
                <select
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value)}
                  aria-label="Invite role"
                  className="px-gutter-xs py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-sm focus:outline-none"
                >
                  <option>Architect</option>
                  <option>Engineer</option>
                  <option>Reviewer</option>
                  <option>Customer</option>
                  <option>Viewer</option>
                </select>
                <button
                  type="submit"
                  className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs bg-light-primary text-light-on-primary rounded-xs font-label text-label-sm uppercase whitespace-nowrap cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                    person_add
                  </span>
                  <span>Invite Member</span>
                </button>
              </form>
            </div>

            <div className="w-full overflow-x-auto">
              <table className="w-full min-w-[640px] text-left border-collapse font-body text-body-sm">
                <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                  <tr>
                    <th
                      scope="col"
                      className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase text-light-on-surface-variant"
                    >
                      Member
                    </th>
                    <th
                      scope="col"
                      className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase text-light-on-surface-variant"
                    >
                      Role
                    </th>
                    <th
                      scope="col"
                      className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase text-light-on-surface-variant"
                    >
                      Discipline
                    </th>
                    <th
                      scope="col"
                      className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase text-light-on-surface-variant"
                    >
                      Access Status
                    </th>
                    <th
                      scope="col"
                      className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase text-light-on-surface-variant text-right"
                    >
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant">
                  {members.map((m) => (
                    <tr key={m.name}>
                      <td className="px-gutter-sm py-gutter-xs">
                        <div className="flex items-center gap-gutter-sm">
                          <SafeImage
                            src={m.avatar}
                            alt={m.name}
                            className="w-7 h-7 rounded-full object-cover border border-light-outline-variant"
                          />
                          <span>{m.name}</span>
                        </div>
                      </td>
                      <td className="px-gutter-sm py-gutter-xs">{m.role}</td>
                      <td className="px-gutter-sm py-gutter-xs text-light-outline">{m.disc}</td>
                      <td className="px-gutter-sm py-gutter-xs">
                        <span className="px-gutter-xs bg-success text-on-success rounded-xs font-label text-label-sm uppercase">
                          {m.status}
                        </span>
                      </td>
                      <td className="px-gutter-sm py-gutter-xs text-right">
                        <button
                          type="button"
                          onClick={() =>
                            setMembers((prev) => prev.filter((item) => item.name !== m.name))
                          }
                          className="px-gutter-xs py-gutter-xs border border-light-outline-variant rounded-xs font-label text-label-sm uppercase text-error hover:border-error cursor-pointer"
                        >
                          Remove
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section
            id="sec-roles"
            className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm"
          >
            <div className="flex items-center justify-between border-b border-light-outline-variant pb-gutter-xs">
              <h2 className="font-headline text-title-lg text-light-on-surface">
                Roles &amp; Permissions
              </h2>
              <span className="font-mono text-mono-sm text-bronze-40">6 ROLES CONFIGURED</span>
            </div>

            <div className="w-full overflow-x-auto">
              <table className="w-full min-w-[600px] text-left border-collapse font-body text-body-sm">
                <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                  <tr>
                    <th scope="col" className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase">
                      Role
                    </th>
                    <th
                      scope="col"
                      className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase text-center"
                    >
                      Edit Model
                    </th>
                    <th
                      scope="col"
                      className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase text-center"
                    >
                      Clash Review
                    </th>
                    <th
                      scope="col"
                      className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase text-center"
                    >
                      Approve Revisions
                    </th>
                    <th
                      scope="col"
                      className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase text-center"
                    >
                      Cost &amp; Reports
                    </th>
                    <th
                      scope="col"
                      className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase text-center"
                    >
                      Org Admin
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant">
                  {roleMatrix.map((r) => (
                    <tr key={r.role}>
                      <td className="px-gutter-sm py-gutter-xs">{r.role}</td>
                      <td className="px-gutter-sm py-gutter-xs text-center">
                        <input
                          type="checkbox"
                          checked={r.editModel}
                          onChange={() => togglePerm(r.role, 'editModel')}
                          aria-label={`${r.role} edit model`}
                          className="rounded-xs text-light-primary cursor-pointer"
                        />
                      </td>
                      <td className="px-gutter-sm py-gutter-xs text-center">
                        <input
                          type="checkbox"
                          checked={r.clashReview}
                          onChange={() => togglePerm(r.role, 'clashReview')}
                          aria-label={`${r.role} clash review`}
                          className="rounded-xs text-light-primary cursor-pointer"
                        />
                      </td>
                      <td className="px-gutter-sm py-gutter-xs text-center">
                        <input
                          type="checkbox"
                          checked={r.approveRevs}
                          onChange={() => togglePerm(r.role, 'approveRevs')}
                          aria-label={`${r.role} approve revisions`}
                          className="rounded-xs text-light-primary cursor-pointer"
                        />
                      </td>
                      <td className="px-gutter-sm py-gutter-xs text-center">
                        <input
                          type="checkbox"
                          checked={r.costReports}
                          onChange={() => togglePerm(r.role, 'costReports')}
                          aria-label={`${r.role} cost and reports`}
                          className="rounded-xs text-light-primary cursor-pointer"
                        />
                      </td>
                      <td className="px-gutter-sm py-gutter-xs text-center">
                        <input
                          type="checkbox"
                          checked={r.orgAdmin}
                          onChange={() => togglePerm(r.role, 'orgAdmin')}
                          aria-label={`${r.role} org admin`}
                          className="rounded-xs text-light-primary cursor-pointer"
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-gutter-md">
            <section
              id="sec-invites"
              className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm"
            >
              <h2 className="font-headline text-title-lg text-light-on-surface">
                Pending Invitations
              </h2>
              <ul className="flex flex-col divide-y divide-light-outline-variant font-body text-body-sm">
                {invites.map((inv, idx) => (
                  <li key={idx} className="py-gutter-xs flex items-center justify-between gap-gutter-sm">
                    <div>
                      <span className="block">{inv.email}</span>
                      <span className="font-mono text-mono-sm text-light-outline">{inv.meta}</span>
                    </div>
                    <span className="px-gutter-xs bg-ivory-95 border border-muted-bronze rounded-xs font-label text-label-sm uppercase text-bronze-40">
                      Pending
                    </span>
                  </li>
                ))}
              </ul>
            </section>

            <section
              id="sec-prefs"
              className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm"
            >
              <h2 className="font-headline text-title-lg text-light-on-surface">
                Workspace Preferences
              </h2>
              <div className="grid grid-cols-2 gap-gutter-sm font-body text-body-sm">
                <div>
                  <label
                    htmlFor="pref-units"
                    className="font-label text-label-sm uppercase text-light-outline block mb-1"
                  >
                    Measurement Units
                  </label>
                  <select
                    id="pref-units"
                    value={units}
                    onChange={(e) => {
                      setUnits(e.target.value);
                      setSavedNotice(false);
                    }}
                    className="w-full px-gutter-xs py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs focus:outline-none"
                  >
                    <option>Dual (ft-in / mm)</option>
                    <option>Metric (mm / m²)</option>
                    <option>Imperial (ft / sq ft)</option>
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="pref-snap"
                    className="font-label text-label-sm uppercase text-light-outline block mb-1"
                  >
                    Auto-Snapshot
                  </label>
                  <select
                    id="pref-snap"
                    value={autoSnap}
                    onChange={(e) => {
                      setAutoSnap(e.target.value);
                      setSavedNotice(false);
                    }}
                    className="w-full px-gutter-xs py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs focus:outline-none"
                  >
                    <option>Every 15 Minutes</option>
                    <option>Every 30 Minutes</option>
                    <option>On Major Commit</option>
                  </select>
                </div>
              </div>
            </section>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-gutter-md">
            <section
              id="sec-security"
              className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm"
            >
              <h2 className="font-headline text-title-lg text-light-on-surface">
                Security &amp; Active Sessions
              </h2>
              <div className="flex flex-col gap-gutter-xs font-body text-body-sm">
                <div className="p-gutter-sm bg-light-surface-container-low border border-light-outline-variant rounded-xs flex items-center justify-between">
                  <div>
                    <span className="block">macOS · Chrome 131 · Scottsdale, AZ</span>
                    <span className="font-mono text-mono-sm text-success">CURRENT SESSION</span>
                  </div>
                  <span className="font-mono text-mono-sm text-light-outline">2FA ON</span>
                </div>
                <div className="p-gutter-sm bg-light-surface-container-low border border-light-outline-variant rounded-xs flex items-center justify-between gap-2">
                  <div>
                    <span className="block">Shared Link · Customer Portal (REV 04.2)</span>
                    <span className="font-mono text-mono-sm text-light-outline">
                      {linkRevoked
                        ? 'LINK REVOKED · ACCESS DISABLED'
                        : 'EXPIRES DEC 28 · READ/APPROVE'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setLinkRevoked(true)}
                    disabled={linkRevoked}
                    className={`px-gutter-xs py-gutter-xs border rounded-xs font-label text-label-sm uppercase ${
                      linkRevoked
                        ? 'border-light-outline-variant text-light-outline cursor-default'
                        : 'border-light-outline-variant text-error hover:border-error cursor-pointer'
                    }`}
                  >
                    {linkRevoked ? 'Revoked' : 'Revoke'}
                  </button>
                </div>
              </div>
            </section>

            <section
              id="sec-logs"
              className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm"
            >
              <h2 className="font-headline text-title-lg text-light-on-surface">Activity Logs</h2>
              <ul className="flex flex-col divide-y divide-light-outline-variant font-body text-body-sm">
                {logs.map((l, idx) => (
                  <li key={idx} className="py-gutter-xs flex justify-between gap-2">
                    <span>{l.text}</span>
                    <span className="font-mono text-mono-sm text-light-outline shrink-0">
                      {l.time}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </main>
      </div>
    </div>
  );
}

// --- 5. UNIFIED ROUTER ENTRYPOINT ---
const VALID_IDS = new Set<ScreenId>(SCREENS.map((s) => s.id));

function parseScreenFromHash(): ScreenId {
  if (typeof window === 'undefined') return 'clash-studio';
  const raw = window.location.hash.replace(/^#\/?/, '').trim() as ScreenId;
  return VALID_IDS.has(raw) ? raw : 'clash-studio';
}

export interface BuildOSPart2AppProps {
  initialScreen?: ScreenId;
  syncHash?: boolean;
}

export default function BuildOSPart2App({ initialScreen, syncHash = true }: BuildOSPart2AppProps = {}) {
  const [currentScreen, setCurrentScreen] = useState<ScreenId>(() => initialScreen ?? parseScreenFromHash());

  const handleNavigate = useCallback((id: ScreenId) => {
    setCurrentScreen(id);
    const targetHash = `#/${id}`;
    if (syncHash && window.location.hash !== targetHash) {
      window.location.hash = targetHash;
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [syncHash]);

  useEffect(() => {
    if (!syncHash) return;
    function onHashChange() {
      setCurrentScreen(parseScreenFromHash());
    }
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  switch (currentScreen) {
    case 'engineering':
      return <EngineeringWorkspaceScreen onNavigate={handleNavigate} />;
    case 'clash-studio':
      return <ClashDetectionStudioScreen onNavigate={handleNavigate} />;
    case 'clash-center':
      return <ClashDetectionCenterScreen onNavigate={handleNavigate} />;
    case 'ai-assistant':
      return <AIAssistantScreen onNavigate={handleNavigate} />;
    case 'collaboration':
      return <CollaborationCenterScreen onNavigate={handleNavigate} />;
    case 'version-control':
      return <VersionControlCenterScreen onNavigate={handleNavigate} />;
    case 'cost-estimation':
      return <QuantityCostEstimationScreen onNavigate={handleNavigate} />;
    case 'project-reports':
      return <ProjectReportsScreen onNavigate={handleNavigate} />;
    case 'marketplace':
      return <ComponentMarketplaceScreen onNavigate={handleNavigate} />;
    case 'customer-portal':
      return <CustomerPortalScreen onNavigate={handleNavigate} />;
    case 'campus':
      return <CampusEditionScreen onNavigate={handleNavigate} />;
    case 'enterprise-admin':
      return <EnterpriseAdminScreen onNavigate={handleNavigate} />;
    case 'org-settings':
      return <OrgSettingsScreen onNavigate={handleNavigate} />;
    default:
      return <ClashDetectionStudioScreen onNavigate={handleNavigate} />;
  }
}

/*
============================================================================
6. REQUIRED INDEX.HTML FONTS & BODY CLASSES
============================================================================
<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>BUILDOS — Unified BIM & Architectural Engineering Suite</title>
    <meta name="description" content="Multidisciplinary BIM engineering workspace, 3D clash detection studio, AI building assistant, version control, cost estimation, and client/enterprise portals." />
    <meta property="og:title" content="BUILDOS — Unified BIM & Architectural Engineering Suite" />
    <meta property="og:description" content="Multidisciplinary BIM engineering workspace, 3D clash detection studio, AI building assistant, version control, cost estimation, and client/enterprise portals." />
    <meta property="og:type" content="website" />
    <meta name="twitter:card" content="summary_large_image" />
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link href="https://fonts.googleapis.com/css2?family=Alata&family=Playfair:wght@400;500;600;700&family=Spline+Sans+Mono:wght@400;500;600&display=swap" rel="stylesheet" />
    <link href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&display=block" rel="stylesheet" />
  </head>
  <body class="bg-light-surface text-light-on-surface font-body antialiased">
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>


*/

/*
============================================================================
7. REQUIRED TAILWIND v4 DESIGN TOKENS (src/index.css)
============================================================================
@import "tailwindcss";

@theme {
  /* Core Palette * /
  --color-deep-navy: #172A35;
  --color-warm-ivory: #EAE4D8;
  --color-muted-bronze: #B18B60;
  --color-soft-stone: #F7F6F2;
  --color-charcoal: #252B2E;
  --color-white: #FFFFFF;
  --color-navy-90: #D1E5F4;
  --color-navy-20: #20333E;
  --color-navy-10: #0A1E28;
  --color-bronze-30: #5E411C;
  --color-bronze-40: #785832;
  --color-bronze-80: #EABF90;
  --color-bronze-95: #FFEEDF;
  --color-ivory-95: #F6F0E4;

  /* Semantic Status * /
  --color-success: #2D5A43;
  --color-on-success: #FFFFFF;
  --color-warning: #785832;
  --color-on-warning: #FFFFFF;
  --color-error: #BA1A1A;
  --color-on-error: #FFFFFF;

  /* Light Surface Tokens * /
  --color-light-primary: #172A35;
  --color-light-on-primary: #FFFFFF;
  --color-light-primary-container: #20333E;
  --color-light-on-primary-container: #EAE4D8;
  --color-light-secondary: #B18B60;
  --color-light-on-secondary: #172A35;
  --color-light-secondary-container: #FFEEDF;
  --color-light-on-secondary-container: #452B08;
  --color-light-surface: #F7F6F2;
  --color-light-on-surface: #172A35;
  --color-light-surface-variant: #EAE4D8;
  --color-light-on-surface-variant: #252B2E;
  --color-light-surface-container-lowest: #FFFFFF;
  --color-light-surface-container-low: #F7F6F2;
  --color-light-surface-container: #EAE4D8;
  --color-light-surface-container-high: #E3E2DF;
  --color-light-surface-container-highest: #CBC6BA;
  --color-light-outline: #5E5F5C;
  --color-light-outline-variant: #C7C7C3;
  --color-light-inverse-surface: #172A35;
  --color-light-inverse-on-surface: #F7F6F2;

  /* Typography * /
  --font-display: "Playfair", Georgia, serif;
  --font-headline: "Playfair", Georgia, serif;
  --font-title: "Alata", sans-serif;
  --font-body: "Alata", sans-serif;
  --font-label: "Alata", sans-serif;
  --font-mono: "Spline Sans Mono", monospace;

  /* Type Scale * /
  --text-display-lg: 3.5rem;
  --text-display-lg--line-height: 3.875rem;
  --text-display-lg--letter-spacing: -0.5px;

  --text-headline-lg: 2.25rem;
  --text-headline-lg--line-height: 2.75rem;
  --text-headline-lg--letter-spacing: -0.2px;

  --text-headline-lg-mobile: 1.625rem;
  --text-headline-lg-mobile--line-height: 2rem;

  --text-headline-md: 1.75rem;
  --text-headline-md--line-height: 2.125rem;

  --text-headline-sm: 1.375rem;
  --text-headline-sm--line-height: 1.75rem;

  --text-title-lg: 1.125rem;
  --text-title-lg--line-height: 1.625rem;
  --text-title-lg--letter-spacing: 0.1px;

  --text-title-md: 1rem;
  --text-title-md--line-height: 1.5rem;
  --text-title-md--letter-spacing: 0.15px;

  --text-title-sm: 0.875rem;
  --text-title-sm--line-height: 1.25rem;
  --text-title-sm--letter-spacing: 0.2px;

  --text-body-lg: 1rem;
  --text-body-lg--line-height: 1.625rem;

  --text-body-md: 0.875rem;
  --text-body-md--line-height: 1.375rem;

  --text-body-sm: 0.75rem;
  --text-body-sm--line-height: 1.125rem;
  --text-body-sm--letter-spacing: 0.1px;

  --text-label-lg: 0.8125rem;
  --text-label-lg--line-height: 1.125rem;
  --text-label-lg--letter-spacing: 0.8px;

  --text-label-md: 0.6875rem;
  --text-label-md--line-height: 1rem;
  --text-label-md--letter-spacing: 1px;

  --text-label-sm: 0.625rem;
  --text-label-sm--line-height: 0.875rem;
  --text-label-sm--letter-spacing: 1.2px;

  --text-mono-md: 0.8125rem;
  --text-mono-md--line-height: 1.125rem;

  --text-mono-sm: 0.6875rem;
  --text-mono-sm--line-height: 1rem;

  /* Spacing Gutters * /
  --spacing-gutter-xs: 4px;
  --spacing-gutter-sm: 8px;
  --spacing-gutter-md: 16px;
  --spacing-gutter-lg: 24px;
  --spacing-gutter-xl: 32px;

  /* Radius * /
  --radius-none: 0px;
  --radius-xs: 2px;
  --radius-sm: 4px;
  --radius-md: 6px;
  --radius-lg: 8px;
}

.material-symbols-outlined,
.material-symbols-rounded,
.material-symbols-sharp {
  display: inline-block;
  width: 1em;
  height: 1em;
  line-height: 1 !important;
  box-sizing: content-box;
  overflow: hidden;
  white-space: nowrap;
  direction: ltr;
  vertical-align: middle;
  font-variation-settings: 'FILL' 0, 'wght' 400, 'GRAD' 0, 'opsz' 20;
}

@media print {
  .no-print {
    display: none !important;
  }
}

*/

/*
============================================================================
8. REQUIRED BACKEND SERVER & GEMINI AI ROUTE (server.ts)
============================================================================
import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;

const BUILDING_MODEL_CONTEXT = `
Project: Sonoran Ridge Residence (REV 04.2 · Multi-Storey BIM)
Lead Architect: Elena Vance, AIA (Studio Principal)
Structural Partner: David Kim, PE
Electrical Lead: Priya Nair, EE
Interior Director: Sofia Laurent
Clients: Marcus & Claire Bennett

Key Canonical Model Metrics:
- Total Rooms: 14 defined rooms across 2 storeys (8 zones on Level 01: Great Room RM-101, Open Kitchen & Dining RM-102, Private Study RM-103, Courtyard RM-104, Foyer RM-105, Mechanical Chase RM-106, Powder Room RM-107, Utility Room RM-108; 6 zones on Level 02: Primary Suite, Guest Bedroom 01, Guest Bedroom 02, Primary Bath, Upper Gallery, Linen/AV Closet).
- Total Gross Floor Area: 4,820 sq ft (447.8 m²): 2,840 sq ft Level 01, 1,980 sq ft Level 02, excluding covered desert terrace.
- Wall Area: 6,410 sq ft across 42 wall segments (South Perimeter Limestone Wall W-104 is 240 mm thick, 2-Hr UL, 54 dB STC, Honed Travertine).
- Doors & Windows: 18 doors (D-101 1,200 mm pivot entry), 24 curtain/punched windows (WN-101 150 mm anodized bronze Schüco FWS 50 mullion, U-factor 0.24 Btu).
- Structural: 16 wide-flange steel columns (C-202 W14x90 at Grid B-2/C-2), W18x50 cantilever roof girder (STR-B12 / B-450, 9,450 mm span, 12 mm camber), 220 mm post-tensioned Level 02 slab (S-220), 185 m³ concrete, 42.0 Tons structural steel.
- Plumbing & HVAC: 112 linear meters primary mains, 8-zone hydronic radiant manifold (PLM-100), 100 mm copper pipe (PLM-204), 450x200 mm / 500x300 mm insulated supply trunks (HVC-D400, HVC-201), DALI-2 recessed 2700K linear track (ELC-L120).
- Rooms without windows: Mechanical Chase 106 (RM-106) and Powder Room 107 (RM-107) rely on mechanical HVAC ventilation. Utility Room 108 (RM-108) shows an untagged clerestory opening in imported PDF sheet A-101.
- Unresolved Geometry Conflicts:
  * CL-104 (Critical Hard Clash): 100 mm copper domestic supply line PLM-204 intersects W18x50 girder STR-B12 web at Grid B-2 Level 02 (+4.15m, 42 mm overlap).
  * CL-105 (Critical Hard Clash): 500x300 supply duct HVC-201 intersects W14x90 steel column STR-C04 flange at Grid C-3 Level 02 (+4.40m).
  * CL-106 (Critical Hard Clash): 50 mm conduit bundle ELC-302 collides with girder STR-B18 bottom flange at Grid B-4 Level 02 (+3.95m).
  * CL-107 (Major Clearance Issue): Return branch HVC-208 vs cable tray ELC-110 at Grid D-2 Level 02 (+4.05m, 18 mm clearance vs 50 mm minimum).
  * CL-108 (Critical Hard Clash): Vertical copper riser PLM-108 intersects perimeter steel spandrel beam STR-B04 at Grid B-1 Level 01 (+3.10m).
- Latest Design Changes (REV 04.1 -> REV 04.2):
  * CR-048: South curtain mullion depth increased from 120 mm to 150 mm (WN-101, +$24,800).
  * W-112: Non-load-bearing kitchen partition removed (-140 sq ft, -$6,200) to merge Kitchen & Dining into 680 sq ft open pavilion.
  * FLR-101: Honed Roman Travertine flooring upgrade (+$11,400).
  * Preliminary Estimated Total Cost: $1,842,500 USD ($1,012,400 Level 01, $648,100 Level 02, $182,000 Site & Terrace).
`;

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.post('/api/assistant', async (req, res) => {
    const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
    const history = Array.isArray(req.body?.history) ? req.body.history : [];

    if (!prompt) {
      res.status(400).json({ error: 'Prompt is required.' });
      return;
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
      res.status(503).json({
        error: 'GEMINI_API_KEY is not configured. Configure GEMINI_API_KEY in Settings > Secrets to enable live AI responses.',
      });
      return;
    }

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const conversationTranscript = history
        .slice(-6)
        .map((m: { role?: string; text?: string }) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.text || ''}`)
        .join('\n');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `${conversationTranscript ? `Prior conversation:\n${conversationTranscript}\n\n` : ''}User query: ${prompt}`,
        config: {
          systemInstruction: `You are the BUILDOS AI Building Assistant analyzing the canonical BIM model for Sonoran Ridge Residence (REV 04.2). Answer concisely, accurately, and strictly grounded in the provided BIM model context. Include relevant model element/sheet references in 'refs' (2 to 4 short tags like 'A-101 · Level 01', 'CL-104 · Grid B-2', 'W-104 · South Wall') and a practical advisory or verification note in 'uncertaintyNote' reminding engineers of coordination limits or missing metadata where relevant. Keep 'answer' to 2-4 crisp sentences.\n\nModel Context:\n${BUILDING_MODEL_CONTEXT}`,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              answer: {
                type: Type.STRING,
                description: 'Concise engineering answer grounded in the Sonoran Ridge Residence REV 04.2 BIM model.',
              },
              refs: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: '2 to 4 relevant BIM sheet, room, clash, or component IDs.',
              },
              uncertaintyNote: {
                type: Type.STRING,
                description: 'Advisory verification or uncertainty note for the engineer.',
              },
            },
            required: ['answer', 'refs', 'uncertaintyNote'],
          },
        },
      });

      const rawText = (response.text ?? '{}').trim();
      const parsed = JSON.parse(rawText) as {
        answer?: string;
        refs?: string[];
        uncertaintyNote?: string;
      };

      res.json({
        answer: parsed.answer || 'No response generated.',
        refs: Array.isArray(parsed.refs) && parsed.refs.length > 0 ? parsed.refs : ['REV 04.2 · Model Index'],
        uncertaintyNote: parsed.uncertaintyNote || 'Advisory model analysis only — verify against stamped engineering drawings.',
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to query AI Building Assistant.';
      console.error('Gemini API error:', err);
      res.status(502).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`BUILDOS server running at http://localhost:${PORT}`);
  });
}

createServer();

*/
