import { describe, expect, it } from 'vitest';
import { parseDXFContent } from './importers';

describe('parseDXFContent', () => {
  it('parses LINE, LWPOLYLINE, CIRCLE, and TEXT entities from ASCII DXF', () => {
    const sampleDxf = [
      '0', 'SECTION',
      '2', 'ENTITIES',
      '0', 'LWPOLYLINE',
      '8', 'A-WALL',
      '70', '1',
      '10', '0', '20', '0',
      '10', '10', '20', '0',
      '10', '10', '20', '8',
      '10', '0', '20', '8',
      '0', 'LINE',
      '8', 'A-PART',
      '10', '5', '20', '0',
      '11', '5', '21', '8',
      '0', 'CIRCLE',
      '8', 'S-COL',
      '10', '5', '20', '4', '40', '0.2',
      '0', 'TEXT',
      '8', 'A-ANNO',
      '10', '2.5', '20', '4', '1', 'Great Room',
      '0', 'ENDSEC',
      '0', 'EOF',
    ].join('\n');

    const res = parseDXFContent(sampleDxf);
    expect(res.unitScaleApplied).toBe(1000);
    expect(res.walls.length).toBe(5);
    expect(res.walls[4].thicknessMm).toBe(140);
    expect(res.columns.length).toBe(1);
    expect(res.columns[0].diameterMm).toBe(400);
    expect(res.roomLabels.length).toBe(1);
    expect(res.roomLabels[0].name).toBe('Great Room');
  });
});
