// Senja Circuit — shared constants, track shape and car roster.
// Everything the other modules need lives here so the track can be
// retuned from one file. All art is drawn in code; no image assets.

// Logical playfield. The canvas scales to fit the browser window.
export const VIEW_W = 1280;
export const VIEW_H = 800;

// Race setup.
export const TOTAL_LAPS = 3;
export const RIVAL_COUNT = 3;
export const TRACK_WIDTH = 96;
export const HALF_WIDTH = TRACK_WIDTH / 2;

// The circuit centreline, as control points of a closed Catmull-Rom
// spline. The shape is an original club circuit: a long start straight,
// a tight hairpin, fast sweepers and a twisty infield section.
export const TRACK_POINTS = [
  [640, 690], [420, 700], [240, 660], [130, 560],
  [110, 420], [190, 300], [330, 250], [430, 300],
  [470, 410], [600, 430], [700, 360], [830, 300],
  [1010, 300], [1140, 380], [1150, 520], [1050, 640],
  [880, 690],
];

// Start line sits on the first spline segment, on the start straight.
export const START_POINT_INDEX = 0;

// Sunset palette: warm asphalt, green infield, terracotta curbs.
export const COLORS = {
  grassLight: '#7fae56',
  grassDark: '#74a24c',
  asphalt: '#3c4148',
  asphaltEdge: '#e8e4d8',
  curbRed: '#d84a3a',
  curbWhite: '#f4f1e6',
  startLine: '#f4f1e6',
  sand: '#d9b380',
  tree: '#3e7a34',
  treeDark: '#356b2d',
  stand: '#8a5a3b',
  hudBg: 'rgba(12, 16, 24, 0.72)',
  hudText: '#f5f2e8',
  hudAccent: '#ffb347',
};

// The four cars. The player drives the orange "Mentari" car; the
// rivals each have their own silhouette accent and racing line offset.
export const CARS = [
  { name: 'MENTARI', color: '#ff7a1a', dark: '#c85a08', number: 7, player: true },
  { name: 'KALA', color: '#19b8a6', dark: '#0e7d71', number: 21, player: false },
  { name: 'SENJA', color: '#8b5cf6', dark: '#5f34b8', number: 33, player: false },
  { name: 'BAYU', color: '#a3e635', dark: '#65a30d', number: 12, player: false },
];

// Car dimensions in world pixels (top-down).
export const CAR_LENGTH = 44;
export const CAR_WIDTH = 22;

// Physics tuning. Units are pixels and seconds.
export const PHYSICS = {
  accel: 340,
  brake: 520,
  reverseAccel: 160,
  maxSpeed: 470,
  maxReverse: 120,
  grip: 3.4,
  steer: 2.6,
  driftGrip: 1.15,
  offTrackDrag: 0.55,
  wallBounce: 0.45,
};

// Deterministic decoration: trees and stands placed by a fixed seed so
// every screenshot and every run look the same.
export const DECOR_SEED = 20261203;
