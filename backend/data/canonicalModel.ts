export const CANONICAL_MODEL_CONTEXT = `
Project: Camelback Ridge Pavilion / Sonoran Ridge Residence (REV 04.2 · Multi-Storey BIM)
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
