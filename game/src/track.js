// Senja Circuit — track geometry: spline sampling, lap progress and
// off-track tests. The track is a closed loop of sampled centreline
// points; every car measures its race position against it.

import { TRACK_POINTS, TRACK_WIDTH, HALF_WIDTH } from './config.js';

// Sample the closed Catmull-Rom spline through the control points.
// Returns an array of {x, y, angle} points, evenly spaced along the
// curve, with angle the direction of travel at that point.
export function sampleTrack(points, samplesPerSegment = 24) {
  const pts = [];
  const n = points.length;
  for (let i = 0; i < n; i++) {
    const p0 = points[(i - 1 + n) % n];
    const p1 = points[i];
    const p2 = points[(i + 1) % n];
    const p3 = points[(i + 2) % n];
    for (let j = 0; j < samplesPerSegment; j++) {
      const t = j / samplesPerSegment;
      const t2 = t * t;
      const t3 = t2 * t;
      const x = 0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t
        + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2
        + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
      const y = 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t
        + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2
        + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
      pts.push({ x, y, angle: 0 });
    }
  }
  // Direction of travel at each sample, from its neighbours.
  for (let i = 0; i < pts.length; i++) {
    const a = pts[(i - 1 + pts.length) % pts.length];
    const b = pts[(i + 1) % pts.length];
    pts[i].angle = Math.atan2(b.y - a.y, b.x - a.x);
  }
  return pts;
}

// Build the runtime track object: samples plus cumulative distance.
export function buildTrack() {
  const samples = sampleTrack(TRACK_POINTS);
  let length = 0;
  for (let i = 0; i < samples.length; i++) {
    const a = samples[i];
    const b = samples[(i + 1) % samples.length];
    a.dist = length;
    length += Math.hypot(b.x - a.x, b.y - a.y);
  }
  return { samples, length, width: TRACK_WIDTH };
}

// Nearest sample to a world position, plus lateral offset from the
// centreline (positive = left of travel direction) and distance.
export function nearestOnTrack(track, x, y) {
  const s = track.samples;
  let best = 0;
  let bestD2 = Infinity;
  for (let i = 0; i < s.length; i++) {
    const dx = s[i].x - x;
    const dy = s[i].y - y;
    const d2 = dx * dx + dy * dy;
    if (d2 < bestD2) {
      bestD2 = d2;
      best = i;
    }
  }
  const p = s[best];
  const nx = Math.cos(p.angle + Math.PI / 2);
  const ny = Math.sin(p.angle + Math.PI / 2);
  const lateral = (x - p.x) * nx + (y - p.y) * ny;
  return { index: best, dist: p.dist, lateral, gap: Math.sqrt(bestD2) };
}

// True while the point is on the asphalt (inside the track edges).
export function isOnTrack(track, x, y) {
  return nearestOnTrack(track, x, y).gap <= HALF_WIDTH - 4;
}

// Advance a car's race progress. `state` keeps the last sample index
// and the total distance covered; returns laps completed. Crossing the
// start line backwards never counts, and a shortcut across the infield
// is caught because the nearest sample jumps backwards.
export function advanceProgress(track, state, x, y) {
  const near = nearestOnTrack(track, x, y);
  const n = track.samples.length;
  let delta = near.index - state.lastIndex;
  if (delta > n / 2) delta -= n;
  if (delta < -n / 2) delta += n;
  // Ignore teleport-sized jumps: the car left the track surface.
  if (Math.abs(delta) > n / 4) delta = 0;
  // Advance by the true arc length between the samples, not the
  // average spacing: samples are uniform in spline parameter, so
  // their spacing varies between straights and corners, and counting
  // samples would lag the car's real distance by up to a hundred
  // pixels on a straight.
  const prevDist = track.samples[(state.lastIndex + n) % n].dist;
  let diff = near.dist - prevDist;
  if (diff > track.length / 2) diff -= track.length;
  if (diff < -track.length / 2) diff += track.length;
  if (delta === 0) diff = 0;
  state.lastIndex = near.index;
  state.distance += diff;
  state.lateral = near.lateral;
  state.onTrack = near.gap <= HALF_WIDTH - 4;
  const laps = Math.floor(state.distance / track.length);
  return laps;
}

export function freshProgress(track) {
  return { lastIndex: 0, distance: 0, lateral: 0, onTrack: true };
}

// World position at a distance along the track, offset sideways.
export function pointAtDistance(track, distance, lateral = 0) {
  const d = ((distance % track.length) + track.length) % track.length;
  const s = track.samples;
  let idx = 0;
  for (let i = 0; i < s.length; i++) {
    if (s[i].dist <= d) idx = i;
    else break;
  }
  const a = s[idx];
  const b = s[(idx + 1) % s.length];
  const segLen = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  const t = Math.min(1, Math.max(0, (d - a.dist) / segLen));
  const x = a.x + (b.x - a.x) * t;
  const y = a.y + (b.y - a.y) * t;
  const nx = Math.cos(a.angle + Math.PI / 2);
  const ny = Math.sin(a.angle + Math.PI / 2);
  return { x: x + nx * lateral, y: y + ny * lateral, angle: a.angle };
}

// Curvature ahead of a distance: average signed turn over the next
// stretch, used by the AI to brake for corners.
export function curvatureAhead(track, distance, lookAhead) {
  const s = track.samples;
  const step = Math.max(1, Math.floor(s.length * lookAhead / track.length / 4));
  let total = 0;
  let count = 0;
  let idx = 0;
  const d = ((distance % track.length) + track.length) % track.length;
  for (let i = 0; i < s.length; i++) {
    if (s[i].dist <= d) idx = i;
    else break;
  }
  for (let k = 0; k < 4; k++) {
    const a = s[(idx + k * step) % s.length];
    const b = s[(idx + (k + 1) * step) % s.length];
    let turn = b.angle - a.angle;
    if (turn > Math.PI) turn -= 2 * Math.PI;
    if (turn < -Math.PI) turn += 2 * Math.PI;
    total += Math.abs(turn);
    count++;
  }
  return count ? total / count : 0;
}
