import type { BoqLineItem } from '../types/estimation';

export interface IBoqService {
  parseCsvImport(csvText: string): BoqLineItem[];
  exportBoqCsv(projectName: string, items: BoqLineItem[]): string;
}

export const localBoqService: IBoqService = {
  parseCsvImport(csvText: string): BoqLineItem[] {
    const lines = csvText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length < 2) return [];
    const imported: BoqLineItem[] = [];
    for (let i = 1; i < lines.length; i++) {
      const cols = lines[i].split(',').map((c) => c.replace(/^"|"$/g, '').trim());
      if (cols.length < 4) continue;
      const qty = Math.max(0, parseFloat(cols[3]) || 0);
      const rate = cols[5] === '' || cols[5] === undefined ? null : Math.max(0, parseFloat(cols[5]) || 0);
      imported.push({
        id: `BOQ-IMP-${Date.now()}-${i}`,
        itemNumber: String(i).padStart(3, '0'),
        itemCode: cols[0] || `IMP-${i}`,
        workSection: '19. Interior Works',
        discipline: 'Architecture',
        packageName: 'Imported BOQ Package',
        description: cols[1] || 'Imported BOQ Item',
        specification: cols[2] || 'Imported specification',
        location: 'Project Wide',
        floorId: 'fl-1',
        floorName: 'All Floors',
        unit: cols[4] || 'Nos',
        quantity: qty,
        rate,
        amount: rate !== null ? Math.round(qty * rate * 100) / 100 : 0,
        rateSource: rate === null ? 'Missing Rate' : 'Market Entry',
        isCompositeRate: true,
        measurementReference: 'Imported BOQ CSV',
        sourceElementIds: [],
        confidence: 'manual-entry',
        isCustomItem: true,
        notes: 'Imported from CSV schedule',
      });
    }
    return imported;
  },

  exportBoqCsv(projectName: string, items: BoqLineItem[]): string {
    const header = [
      'Item No',
      'Code',
      'Work Section',
      'Discipline',
      'Floor',
      'Description',
      'Specification',
      'Unit',
      'Quantity',
      'Rate',
      'Amount',
      'Rate Source',
      'Confidence',
      'Measurement Reference',
      'Notes',
    ].join(',');
    const esc = (v: string | number | null | undefined) =>
      `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = items.map((it) =>
      [
        esc(it.itemNumber),
        esc(it.itemCode),
        esc(it.workSection),
        esc(it.discipline),
        esc(it.floorName),
        esc(it.description),
        esc(it.specification),
        esc(it.unit),
        it.quantity,
        it.rate ?? 'PENDING',
        it.amount,
        esc(it.rateSource),
        esc(it.confidence),
        esc(it.measurementReference),
        esc(`${projectName} · ${it.notes}`),
      ].join(',')
    );
    return [header, ...rows].join('\n');
  },
};
