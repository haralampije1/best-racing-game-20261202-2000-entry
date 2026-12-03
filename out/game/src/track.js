// Track generation from segment definitions. Builds a centerline with normals, then expands
// to track edges, grass, rumble strips, and a racing line for AI.
import { FIELD, TRACK_WIDTH, TRACK_EDGE_WIDTH, GRASS_WIDTH, CURRENT_TRACK, TRACKS } from './config.js';

export const TRACK_TYPES = {
  STRAIGHT: 0,
  TURN: 1,
};

export function vec2(x, y) { return { x, y }; }
export function add(a, b) { return vec2(a.x + b.x, a.y + b.y); }
export function sub(a, b) { return vec2(a.x - b.x, a.y - b.y); }
export function mul(v, s) { return vec2(v.x * s, v.y * s); }
export function len(v) { return Math.hypot(v.x, v.y); }
export function norm(v) { const l = len(v); return l > 0 ? mul(v, 1 / l) : vec2(0, 0); }
export function rot(v, a) { const c = Math.cos(a), s = Math.sin(a); return vec2(v.x * c - v.y * s, v.x * s + v.y * c); }
export function dot(a, b) { return a.x * b.x + a.y * b.y; }
export function lerp(a, b, t) { return vec2(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t); }

/** Build the track centerline from segments, returning an array of points with tangents and normals. */
function buildCenterline(segments, startGrid) {
  const points = [];
  let pos = vec2(FIELD.width / 2 + startGrid.x, FIELD.height / 2 + startGrid.y);
  let angle = startGrid.angle;
  let totalDist = 0;

  const addPoint = (p, a, d, segIndex, segT) => {
    const tangent = vec2(Math.cos(a), Math.sin(a));
    const normal = vec2(-tangent.y, tangent.x);
    points.push({ pos: { ...p }, angle, tangent, normal, dist: d, segIndex, segT });
  };

  addPoint(pos, angle, totalDist, 0, 0);

  for (let segIndex = 0; segIndex < segments.length; segIndex++) {
    const seg = segments[segIndex];
    if (seg.type === 'straight') {
      const steps = Math.max(8, Math.ceil(seg.length / 30));
      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        const p = add(pos, mul(vec2(Math.cos(angle), Math.sin(angle)), seg.length * t));
        addPoint(p, angle, totalDist + seg.length * t, segIndex, t);
      }
      pos = add(pos, mul(vec2(Math.cos(angle), Math.sin(angle)), seg.length));
      totalDist += seg.length;
    } else if (seg.type === 'turn') {
      const direction = seg.direction || 1;
      const radius = seg.radius;
      const center = add(pos, mul(vec2(-Math.sin(angle), Math.cos(angle)), radius * direction));
      const startAngle = angle - direction * Math.PI / 2;
      const steps = Math.max(12, Math.ceil(Math.abs(seg.angle) * radius / 25));
      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        const a = startAngle + direction * seg.angle * t;
        const p = add(center, mul(vec2(Math.cos(a + direction * Math.PI / 2), Math.sin(a + direction * Math.PI / 2)), radius * direction));
        addPoint(p, a, totalDist + Math.abs(seg.angle) * radius * t, segIndex, t);
      }
      pos = add(center, mul(vec2(Math.cos(startAngle + direction * seg.angle + direction * Math.PI / 2), Math.sin(startAngle + direction * seg.angle + direction * Math.PI / 2)), radius * direction));
      angle = startAngle + direction * seg.angle;
      totalDist += Math.abs(seg.angle) * radius;
    }
  }

  // Close the loop: ensure the last point connects to the first
  const first = points[0];
  const last = points[points.length - 1];
  const closingDist = len(sub(first.pos, last.pos));
  if (closingDist > 1) {
    const steps = Math.max(4, Math.ceil(closingDist / 30));
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const p = lerp(last.pos, first.pos, t);
      const a = last.angle + (first.angle - last.angle) * t;
      addPoint(p, a, totalDist + closingDist * t, segments.length - 1, 1);
    }
    totalDist += closingDist;
  }

  // Update total length on all points
  points.forEach(p => { p.totalLength = totalDist; });

  return points;
}

/** Expand centerline to track edges, grass, rumble, and racing line. */
export function createTrack() {
  const trackDef = TRACKS[CURRENT_TRACK];
  const centerline = buildCenterline(trackDef.segments, trackDef.startGrid);

  const halfTrack = TRACK_WIDTH / 2;
  const halfEdge = TRACK_EDGE_WIDTH / 2;
  const halfGrass = GRASS_WIDTH / 2;

  const track = {
    name: trackDef.name,
    laps: trackDef.laps,
    length: centerline[centerline.length - 1].dist,
    centerline,
    leftEdge: [],
    rightEdge: [],
    leftGrass: [],
    rightGrass: [],
    leftRumble: [],
    rightRumble: [],
    racingLine: [],
    startLine: { start: centerline[0].pos, angle: centerline[0].angle },
  };

  // Build edges and racing line
  for (let i = 0; i < centerline.length; i++) {
    const p = centerline[i];
    const n = p.normal;
    const t = p.tangent;

    // Track edges
    track.leftEdge.push(add(p.pos, mul(n, halfTrack)));
    track.rightEdge.push(sub(p.pos, mul(n, halfTrack)));

    // Grass edges
    track.leftGrass.push(add(p.pos, mul(n, halfTrack + halfGrass)));
    track.rightGrass.push(sub(p.pos, mul(n, halfTrack + halfGrass)));

    // Rumble strips (inside track edges)
    track.leftRumble.push(add(p.pos, mul(n, halfTrack - halfEdge)));
    track.rightRumble.push(sub(p.pos, mul(n, halfTrack - halfEdge)));

    // Racing line: slightly inside the track, biased toward apex
    const racingOffset = halfTrack * 0.35;
    track.racingLine.push(add(p.pos, mul(n, -racingOffset)));
  }

  // Build segments for collision/rendering
  track.segments = [];
  for (let i = 0; i < centerline.length - 1; i++) {
    track.segments.push({
      centerA: centerline[i].pos,
      centerB: centerline[i + 1].pos,
      leftA: track.leftEdge[i],
      leftB: track.leftEdge[i + 1],
      rightA: track.rightEdge[i],
      rightB: track.rightEdge[i + 1],
      leftGrassA: track.leftGrass[i],
      leftGrassB: track.leftGrass[i + 1],
      rightGrassA: track.rightGrass[i],
      rightGrassB: track.rightGrass[i + 1],
      dist: centerline[i].dist,
      length: len(sub(centerline[i + 1].pos, centerline[i].pos)),
    });
  }

  // Closing segment
  const lastIdx = centerline.length - 1;
  track.segments.push({
    centerA: centerline[lastIdx].pos,
    centerB: centerline[0].pos,
    leftA: track.leftEdge[lastIdx],
    leftB: track.leftEdge[0],
    rightA: track.rightEdge[lastIdx],
    rightB: track.rightEdge[0],
    leftGrassA: track.leftGrass[lastIdx],
    leftGrassB: track.leftGrass[0],
    rightGrassA: track.rightGrass[lastIdx],
    rightGrassB: track.rightGrass[0],
    dist: centerline[lastIdx].dist,
    length: len(sub(centerline[0].pos, centerline[lastIdx].pos)),
  });

  return track;
}

/** Get track position (distance along track, lateral offset) from world position. */
export function getTrackPosition(track, worldPos) {
  let bestDist = Infinity;
  let bestSeg = -1;
  let bestT = 0;
  let bestLateral = 0;

  for (let i = 0; i < track.segments.length; i++) {
    const seg = track.segments[i];
    const a = seg.centerA;
    const b = seg.centerB;
    const ab = sub(b, a);
    const ap = sub(worldPos, a);
    const abLen2 = dot(ab, ab);
    if (abLen2 === 0) continue;
    let t = dot(ap, ab) / abLen2;
    t = Math.max(0, Math.min(1, t));
    const closest = add(a, mul(ab, t));
    const lateral = len(sub(worldPos, closest));
    const dist = seg.dist + t * seg.length;
    if (lateral < bestDist) {
      bestDist = lateral;
      bestSeg = i;
      bestT = t;
      bestLateral = lateral;
    }
  }

  if (bestSeg >= 0) {
    const seg = track.segments[bestSeg];
    const center = add(seg.centerA, mul(sub(seg.centerB, seg.centerA), bestT));
    const toPos = sub(worldPos, center);
    const lateral = dot(toPos, norm(vec2(-(seg.centerB.y - seg.centerA.y), seg.centerB.x - seg.centerA.x)));
    return {
      dist: seg.dist + bestT * seg.length,
      lateral,
      segment: bestSeg,
      t: bestT,
    };
  }

  return { dist: 0, lateral: 0, segment: 0, t: 0 };
}

/** Get racing line target position and angle at a given distance. */
export function getRacingLineTarget(track, dist) {
  const len = track.length;
  const d = ((dist % len) + len) % len;
  const idx = Math.floor(d / len * (track.racingLine.length - 1));
  const nextIdx = (idx + 1) % track.racingLine.length;
  const t = (d / len * (track.racingLine.length - 1)) - idx;
  const pos = lerp(track.racingLine[idx], track.racingLine[nextIdx], t);
  const angle = Math.atan2(track.racingLine[nextIdx].y - track.racingLine[idx].y, track.racingLine[nextIdx].x - track.racingLine[idx].x);
  return { pos, angle };
}

/** Check if a position is on track (within track edges). */
export function isOnTrack(track, pos) {
  const tp = getTrackPosition(track, pos);
  return Math.abs(tp.lateral) <= TRACK_WIDTH / 2 + 5;
}

/** Check if a position is on grass. */
export function isOnGrass(track, pos) {
  const tp = getTrackPosition(track, pos);
  return Math.abs(tp.lateral) > TRACK_WIDTH / 2 + TRACK_EDGE_WIDTH;
}