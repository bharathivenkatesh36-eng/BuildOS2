import type { BoundingBox3D } from './spatialIndex';

export interface OrientedBox3D {
  center: { x: number; y: number; z: number };
  /** Half-extents along local X (width/2), Y (depth/2), Z (height/2) in mm */
  halfExtents: { x: number; y: number; z: number };
  /** Rotation around vertical Z axis in CAD XY plan (degrees) */
  rotationDeg: number;
  aabb: BoundingBox3D;
}

export interface GeometricIntersectionResult {
  overlap: boolean;
  penetrationMm: number;
  minGapMm: number;
  overlapVolumeCm3: number;
  intersectionBox: BoundingBox3D;
}

export function makeAabbOrientedBox(box: BoundingBox3D): OrientedBox3D {
  return {
    center: {
      x: (box.minX + box.maxX) / 2,
      y: (box.minY + box.maxY) / 2,
      z: (box.minZ + box.maxZ) / 2,
    },
    halfExtents: {
      x: Math.max(1, (box.maxX - box.minX) / 2),
      y: Math.max(1, (box.maxY - box.minY) / 2),
      z: Math.max(1, (box.maxZ - box.minZ) / 2),
    },
    rotationDeg: 0,
    aabb: box,
  };
}

export function makeRotatedOrientedBox(
  centerX: number,
  centerY: number,
  minZ: number,
  widthMm: number,
  depthMm: number,
  heightMm: number,
  rotationDeg: number
): OrientedBox3D {
  const rad = (rotationDeg * Math.PI) / 180;
  const cos = Math.abs(Math.cos(rad));
  const sin = Math.abs(Math.sin(rad));
  const halfW = (widthMm * cos + depthMm * sin) / 2;
  const halfD = (widthMm * sin + depthMm * cos) / 2;
  const maxZ = minZ + heightMm;
  return {
    center: { x: centerX, y: centerY, z: minZ + heightMm / 2 },
    halfExtents: {
      x: Math.max(1, widthMm / 2),
      y: Math.max(1, depthMm / 2),
      z: Math.max(1, heightMm / 2),
    },
    rotationDeg,
    aabb: {
      minX: centerX - halfW,
      maxX: centerX + halfW,
      minY: centerY - halfD,
      maxY: centerY + halfD,
      minZ,
      maxZ,
    },
  };
}

/**
 * Exact 2D Separating Axis Theorem (SAT) overlap depth for rotated XY rectangles,
 * combined with Z-axis interval overlap for 3D Z-rotated building members.
 */
function sat2DAndZRelation(a: OrientedBox3D, b: OrientedBox3D): {
  overlap: boolean;
  penetrationMm: number;
  minGapMm: number;
} {
  // Fast vertical Z check first
  const aMinZ = a.center.z - a.halfExtents.z;
  const aMaxZ = a.center.z + a.halfExtents.z;
  const bMinZ = b.center.z - b.halfExtents.z;
  const bMaxZ = b.center.z + b.halfExtents.z;
  const overlapZ = Math.min(aMaxZ, bMaxZ) - Math.max(aMinZ, bMinZ);

  // If both axis-aligned (rotationDeg ~ 0), standard AABB math is exact
  const isAxisAligned =
    Math.abs(a.rotationDeg % 90) < 0.01 && Math.abs(b.rotationDeg % 90) < 0.01;

  if (isAxisAligned) {
    const ox = Math.min(a.aabb.maxX, b.aabb.maxX) - Math.max(a.aabb.minX, b.aabb.minX);
    const oy = Math.min(a.aabb.maxY, b.aabb.maxY) - Math.max(a.aabb.minY, b.aabb.minY);
    if (ox > 0 && oy > 0 && overlapZ > 0) {
      return {
        overlap: true,
        penetrationMm: Math.round(Math.min(ox, oy, overlapZ)),
        minGapMm: 0,
      };
    }
    const gapX = Math.max(0, -ox);
    const gapY = Math.max(0, -oy);
    const gapZ = Math.max(0, -overlapZ);
    return {
      overlap: false,
      penetrationMm: 0,
      minGapMm: Math.round(Math.hypot(gapX, gapY, gapZ)),
    };
  }

  // Oriented 2D SAT across the 4 local XY axes of A and B
  const rA = (a.rotationDeg * Math.PI) / 180;
  const rB = (b.rotationDeg * Math.PI) / 180;
  const uAx = { x: Math.cos(rA), y: Math.sin(rA) };
  const uAy = { x: -Math.sin(rA), y: Math.cos(rA) };
  const uBx = { x: Math.cos(rB), y: Math.sin(rB) };
  const uBy = { x: -Math.sin(rB), y: Math.cos(rB) };

  const dx = b.center.x - a.center.x;
  const dy = b.center.y - a.center.y;

  const axes = [uAx, uAy, uBx, uBy];
  let minOverlap2D = Infinity;
  let maxGap2D = 0;

  for (const axis of axes) {
    const distOnAxis = Math.abs(dx * axis.x + dy * axis.y);
    const projA =
      a.halfExtents.x * Math.abs(uAx.x * axis.x + uAx.y * axis.y) +
      a.halfExtents.y * Math.abs(uAy.x * axis.x + uAy.y * axis.y);
    const projB =
      b.halfExtents.x * Math.abs(uBx.x * axis.x + uBx.y * axis.y) +
      b.halfExtents.y * Math.abs(uBy.x * axis.x + uBy.y * axis.y);

    const overlap = projA + projB - distOnAxis;
    if (overlap <= 0) {
      maxGap2D = Math.max(maxGap2D, -overlap);
    } else {
      minOverlap2D = Math.min(minOverlap2D, overlap);
    }
  }

  if (maxGap2D === 0 && overlapZ > 0) {
    return {
      overlap: true,
      penetrationMm: Math.round(Math.min(minOverlap2D, overlapZ)),
      minGapMm: 0,
    };
  }

  const gapZ = Math.max(0, -overlapZ);
  return {
    overlap: false,
    penetrationMm: 0,
    minGapMm: Math.round(Math.hypot(maxGap2D, gapZ)),
  };
}

/**
 * Narrow-phase 3D geometric comparison returning overlap depth, surface distance,
 * overlap volume in cm³, and exact intersection bounding region.
 */
export function computeNarrowPhaseRelation(
  a: OrientedBox3D,
  b: OrientedBox3D
): GeometricIntersectionResult {
  const sat = sat2DAndZRelation(a, b);
  const ixMin = Math.max(a.aabb.minX, b.aabb.minX);
  const ixMax = Math.min(a.aabb.maxX, b.aabb.maxX);
  const iyMin = Math.max(a.aabb.minY, b.aabb.minY);
  const iyMax = Math.min(a.aabb.maxY, b.aabb.maxY);
  const izMin = Math.max(a.aabb.minZ, b.aabb.minZ);
  const izMax = Math.min(a.aabb.maxZ, b.aabb.maxZ);

  const ox = ixMax - ixMin;
  const oy = iyMax - iyMin;
  const oz = izMax - izMin;

  if (sat.overlap && ox > 0 && oy > 0 && oz > 0) {
    // Convert mm³ -> cm³ (1 cm³ = 1000 mm³)
    const volCm3 = Math.round(((ox * oy * oz) / 1000) * 10) / 10;
    return {
      overlap: true,
      penetrationMm: sat.penetrationMm,
      minGapMm: 0,
      overlapVolumeCm3: Math.max(0.1, volCm3),
      intersectionBox: {
        minX: Math.round(ixMin),
        maxX: Math.round(ixMax),
        minY: Math.round(iyMin),
        maxY: Math.round(iyMax),
        minZ: Math.round(izMin),
        maxZ: Math.round(izMax),
      },
    };
  }

  // Nearest midpoint between closest bounding faces for clearance marker placement
  const cx =
    ox >= 0
      ? (ixMin + ixMax) / 2
      : a.aabb.maxX < b.aabb.minX
      ? (a.aabb.maxX + b.aabb.minX) / 2
      : (b.aabb.maxX + a.aabb.minX) / 2;
  const cy =
    oy >= 0
      ? (iyMin + iyMax) / 2
      : a.aabb.maxY < b.aabb.minY
      ? (a.aabb.maxY + b.aabb.minY) / 2
      : (b.aabb.maxY + a.aabb.minY) / 2;
  const cz =
    oz >= 0
      ? (izMin + izMax) / 2
      : a.aabb.maxZ < b.aabb.minZ
      ? (a.aabb.maxZ + b.aabb.minZ) / 2
      : (b.aabb.maxZ + a.aabb.minZ) / 2;

  return {
    overlap: false,
    penetrationMm: 0,
    minGapMm: sat.minGapMm,
    overlapVolumeCm3: 0,
    intersectionBox: {
      minX: Math.round(cx - 110),
      maxX: Math.round(cx + 110),
      minY: Math.round(cy - 110),
      maxY: Math.round(cy + 110),
      minZ: Math.round(cz - 110),
      maxZ: Math.round(cz + 110),
    },
  };
}
