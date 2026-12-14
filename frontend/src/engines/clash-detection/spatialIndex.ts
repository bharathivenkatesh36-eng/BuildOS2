export interface BoundingBox3D {
  minX: number;
  minY: number;
  minZ: number;
  maxX: number;
  maxY: number;
  maxZ: number;
}

export interface SpatialEntry<T> {
  id: string;
  box: BoundingBox3D;
  item: T;
}

/**
 * 3D Uniform Spatial Hash Grid for broad-phase clash candidate indexing.
 * Avoids O(N^2) all-pairs checks on multi-storey BIM buildings by partitioning
 * 3D millimeter geometry into coarse spatial voxels.
 */
export class SpatialGrid3D<T> {
  private readonly cellSizeMm: number;
  private readonly cells = new Map<string, SpatialEntry<T>[]>();
  private readonly entries: SpatialEntry<T>[] = [];

  constructor(cellSizeMm = 2400) {
    this.cellSizeMm = Math.max(500, cellSizeMm);
  }

  insert(id: string, box: BoundingBox3D, item: T): void {
    const entry: SpatialEntry<T> = { id, box, item };
    this.entries.push(entry);

    const x0 = Math.floor(box.minX / this.cellSizeMm);
    const x1 = Math.floor(box.maxX / this.cellSizeMm);
    const y0 = Math.floor(box.minY / this.cellSizeMm);
    const y1 = Math.floor(box.maxY / this.cellSizeMm);
    const z0 = Math.floor(box.minZ / this.cellSizeMm);
    const z1 = Math.floor(box.maxZ / this.cellSizeMm);

    for (let x = x0; x <= x1; x++) {
      for (let y = y0; y <= y1; y++) {
        for (let z = z0; z <= z1; z++) {
          const key = `${x},${y},${z}`;
          const bucket = this.cells.get(key);
          if (bucket) bucket.push(entry);
          else this.cells.set(key, [entry]);
        }
      }
    }
  }

  /**
   * Returns deduplicated nearby entries whose broad-phase expanded box overlaps `queryBox`.
   */
  query(queryBox: BoundingBox3D, expandMm = 0): SpatialEntry<T>[] {
    const minX = queryBox.minX - expandMm;
    const maxX = queryBox.maxX + expandMm;
    const minY = queryBox.minY - expandMm;
    const maxY = queryBox.maxY + expandMm;
    const minZ = queryBox.minZ - expandMm;
    const maxZ = queryBox.maxZ + expandMm;

    const x0 = Math.floor(minX / this.cellSizeMm);
    const x1 = Math.floor(maxX / this.cellSizeMm);
    const y0 = Math.floor(minY / this.cellSizeMm);
    const y1 = Math.floor(maxY / this.cellSizeMm);
    const z0 = Math.floor(minZ / this.cellSizeMm);
    const z1 = Math.floor(maxZ / this.cellSizeMm);

    const seen = new Set<string>();
    const results: SpatialEntry<T>[] = [];

    for (let x = x0; x <= x1; x++) {
      for (let y = y0; y <= y1; y++) {
        for (let z = z0; z <= z1; z++) {
          const bucket = this.cells.get(`${x},${y},${z}`);
          if (!bucket) continue;
          for (const entry of bucket) {
            if (seen.has(entry.id)) continue;
            seen.add(entry.id);
            const eb = entry.box;
            if (
              eb.maxX >= minX &&
              eb.minX <= maxX &&
              eb.maxY >= minY &&
              eb.minY <= maxY &&
              eb.maxZ >= minZ &&
              eb.minZ <= maxZ
            ) {
              results.push(entry);
            }
          }
        }
      }
    }

    return results;
  }

  getAllEntries(): SpatialEntry<T>[] {
    return this.entries;
  }
}

export function boxesWithinMargin(a: BoundingBox3D, b: BoundingBox3D, marginMm: number): boolean {
  return (
    a.maxX + marginMm >= b.minX &&
    a.minX - marginMm <= b.maxX &&
    a.maxY + marginMm >= b.minY &&
    a.minY - marginMm <= b.maxY &&
    a.maxZ + marginMm >= b.minZ &&
    a.minZ - marginMm <= b.maxZ
  );
}
