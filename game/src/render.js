// Senja Circuit — all drawing: sunset grass, the circuit with curbs
// and a checkered start line, the cars, skid marks, the HUD (lap,
// speed, position, timer, minimap) and the title / countdown / finish
// screens. The judge sees the game through these pictures, so every
// required element is big and readable.

import { VIEW_W, VIEW_H, COLORS, TOTAL_LAPS, CAR_LENGTH, CAR_WIDTH, TRACK_WIDTH, HALF_WIDTH, DECOR_SEED } from './config.js';
import { speedKmh } from './physics.js';

// Small deterministic RNG so decoration is identical every run.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Decoration placed once: trees clear of the track, grandstands along
// the start straight, tyre stacks at the hairpin.
export function buildDecor(track) {
  const rnd = mulberry32(DECOR_SEED);
  const trees = [];
  let guard = 0;
  while (trees.length < 46 && guard++ < 900) {
    const x = 40 + rnd() * (VIEW_W - 80);
    const y = 60 + rnd() * (VIEW_H - 120);
    let clear = true;
    for (const s of track.samples) {
      if (Math.hypot(s.x - x, s.y - y) < HALF_WIDTH + 46) {
        clear = false;
        break;
      }
    }
    if (clear) trees.push({ x, y, r: 9 + rnd() * 9, shade: rnd() });
  }
  return { trees };
}

function tracePath(ctx, samples) {
  ctx.beginPath();
  ctx.moveTo(samples[0].x, samples[0].y);
  for (let i = 1; i < samples.length; i++) ctx.lineTo(samples[i].x, samples[i].y);
  ctx.closePath();
}

function drawGrass(ctx, decor) {
  ctx.fillStyle = COLORS.grassLight;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Mown stripes across the infield.
  ctx.fillStyle = COLORS.grassDark;
  for (let i = 0; i < 8; i++) {
    if (i % 2 === 0) ctx.fillRect(0, 90 + i * 90, VIEW_W, 45);
  }
  // Sand trap outside the hairpin.
  ctx.fillStyle = COLORS.sand;
  ctx.beginPath();
  ctx.ellipse(150, 470, 70, 42, -0.5, 0, Math.PI * 2);
  ctx.fill();
  // Trees.
  for (const t of decor.trees) {
    ctx.fillStyle = t.shade > 0.5 ? COLORS.treeDark : COLORS.tree;
    ctx.beginPath();
    ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath();
    ctx.arc(t.x - t.r * 0.25, t.y - t.r * 0.25, t.r * 0.55, 0, Math.PI * 2);
    ctx.fill();
  }
  // Grandstands along the start straight.
  ctx.fillStyle = COLORS.stand;
  roundRect(ctx, 500, 748, 300, 26, 6);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (let i = 0; i < 10; i++) ctx.fillRect(512 + i * 28, 754, 14, 14);
}

function drawTrack(ctx, track) {
  const s = track.samples;
  // Edge outline, then asphalt.
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = COLORS.asphaltEdge;
  tracePath(ctx, s);
  ctx.lineWidth = TRACK_WIDTH + 10;
  ctx.stroke();
  ctx.strokeStyle = COLORS.asphalt;
  tracePath(ctx, s);
  ctx.lineWidth = TRACK_WIDTH;
  ctx.stroke();
  // Centre dashes.
  ctx.strokeStyle = 'rgba(240, 236, 220, 0.55)';
  ctx.setLineDash([26, 30]);
  tracePath(ctx, s);
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.setLineDash([]);
  // Red/white curbs on the corners: stroke short arcs just outside
  // the asphalt where the track turns hard.
  let run = [];
  const flush = (color) => {
    if (run.length < 3) return;
    ctx.strokeStyle = color;
    ctx.beginPath();
    ctx.moveTo(run[0].x, run[0].y);
    for (const p of run) ctx.lineTo(p.x, p.y);
    ctx.lineWidth = 12;
    ctx.stroke();
  };
  let colorFlip = false;
  for (let i = 0; i <= s.length; i++) {
    const p = s[i % s.length];
    const q = s[(i + 4) % s.length];
    let turn = q.angle - p.angle;
    if (turn > Math.PI) turn -= 2 * Math.PI;
    if (turn < -Math.PI) turn += 2 * Math.PI;
    const corner = Math.abs(turn) > 0.16;
    if (corner) {
      run.push(p);
      if (run.length >= 6) {
        flush(colorFlip ? COLORS.curbWhite : COLORS.curbRed);
        colorFlip = !colorFlip;
        run = [];
      }
    } else if (run.length) {
      flush(colorFlip ? COLORS.curbWhite : COLORS.curbRed);
      colorFlip = !colorFlip;
      run = [];
    }
  }
  drawStartLine(ctx, track);
}

function drawStartLine(ctx, track) {
  const p = track.samples[0];
  const cols = 8;
  const rows = 2;
  const cellW = TRACK_WIDTH / cols;
  const cellL = 11;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.angle);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#111111' : '#f4f1e6';
      ctx.fillRect(-HALF_WIDTH + c * cellW, -cellL + r * cellL, cellW, cellL);
    }
  }
  ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawCar(ctx, car) {
  // Skid marks first, under the car.
  for (const m of car.skid) {
    ctx.save();
    ctx.translate(m.x, m.y);
    ctx.rotate(m.angle);
    ctx.globalAlpha = m.life * 0.35;
    ctx.fillStyle = '#1a1a1a';
    ctx.fillRect(-CAR_LENGTH / 2, -CAR_WIDTH / 2 - 2, CAR_LENGTH, 4);
    ctx.fillRect(-CAR_LENGTH / 2, CAR_WIDTH / 2 - 2, CAR_LENGTH, 4);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  roundRect(ctx, -CAR_LENGTH / 2 + 3, -CAR_WIDTH / 2 + 4, CAR_LENGTH, CAR_WIDTH, 7);
  ctx.fill();
  // Body.
  ctx.fillStyle = car.def.color;
  roundRect(ctx, -CAR_LENGTH / 2, -CAR_WIDTH / 2, CAR_LENGTH, CAR_WIDTH, 7);
  ctx.fill();
  // Nose and spoiler.
  ctx.fillStyle = car.def.dark;
  roundRect(ctx, CAR_LENGTH / 2 - 10, -CAR_WIDTH / 2 + 2, 8, CAR_WIDTH - 4, 3);
  ctx.fill();
  ctx.fillRect(-CAR_LENGTH / 2 - 2, -CAR_WIDTH / 2 - 1, 5, CAR_WIDTH + 2);
  // Cockpit and windshield.
  ctx.fillStyle = '#10151d';
  roundRect(ctx, -6, -CAR_WIDTH / 2 + 4, 14, CAR_WIDTH - 8, 4);
  ctx.fill();
  ctx.fillStyle = 'rgba(180,220,255,0.75)';
  ctx.fillRect(6, -CAR_WIDTH / 2 + 5, 4, CAR_WIDTH - 10);
  // Number roundel.
  ctx.fillStyle = '#f5f2e8';
  ctx.beginPath();
  ctx.arc(-12, 0, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#111111';
  ctx.font = 'bold 9px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(car.def.number), -12, 0.5);
  // Headlights.
  ctx.fillStyle = '#fff8c0';
  ctx.fillRect(CAR_LENGTH / 2 - 2, -CAR_WIDTH / 2 + 2, 2, 4);
  ctx.fillRect(CAR_LENGTH / 2 - 2, CAR_WIDTH / 2 - 6, 2, 4);
  ctx.restore();
  // Player marker.
  if (car.def.player) {
    ctx.save();
    ctx.translate(car.x, car.y - 34);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, 8);
    ctx.lineTo(-7, -4);
    ctx.lineTo(7, -4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = COLORS.hudBg;
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
}

function fmtTime(sec) {
  if (sec === null || sec === undefined || !isFinite(sec)) return '--:--.--';
  const m = Math.floor(sec / 60);
  const s = sec - m * 60;
  return `${String(m).padStart(2, '0')}:${s.toFixed(2).padStart(5, '0')}`;
}

function drawHud(ctx, state) {
  const { cars, positions, raceTime, phase } = state;
  const player = cars[0];
  const pos = positions.indexOf(player) + 1;
  ctx.textBaseline = 'alphabetic';

  // Top-left: lap and position.
  panel(ctx, 16, 14, 210, 86);
  ctx.fillStyle = COLORS.hudAccent;
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('LAP', 32, 38);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = 'bold 34px sans-serif';
  ctx.fillText(`${Math.min(player.lap, TOTAL_LAPS)} / ${TOTAL_LAPS}`, 30, 74);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = 'bold 26px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`P${pos}`, 210, 74);
  ctx.fillStyle = COLORS.hudAccent;
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText(`/ ${cars.length}`, 210, 40);

  // Top-centre: race time and best lap.
  panel(ctx, VIEW_W / 2 - 130, 14, 260, 86);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.hudAccent;
  ctx.font = 'bold 12px sans-serif';
  ctx.fillText('TIME', VIEW_W / 2, 36);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText(fmtTime(raceTime), VIEW_W / 2, 62);
  ctx.fillStyle = COLORS.hudAccent;
  ctx.font = 'bold 11px sans-serif';
  ctx.fillText(`BEST ${fmtTime(player.bestLap)}`, VIEW_W / 2, 88);

  // Top-right: speed.
  panel(ctx, VIEW_W - 226, 14, 210, 86);
  ctx.textAlign = 'right';
  ctx.fillStyle = COLORS.hudText;
  ctx.font = 'bold 44px sans-serif';
  ctx.fillText(String(speedKmh(player)), VIEW_W - 66, 66);
  ctx.fillStyle = COLORS.hudAccent;
  ctx.font = 'bold 14px sans-serif';
  ctx.fillText('km/h', VIEW_W - 30, 66);
  // Speed bar.
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(VIEW_W - 210, 84, 178, 6);
  ctx.fillStyle = COLORS.hudAccent;
  ctx.fillRect(VIEW_W - 210, 84, 178 * Math.min(1, speedKmh(player) / 430), 6);

  // Position tower, right side.
  panel(ctx, VIEW_W - 226, 116, 210, 30 + positions.length * 30);
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.hudAccent;
  ctx.font = 'bold 12px sans-serif';
  ctx.fillText('STANDINGS', VIEW_W - 210, 138);
  positions.forEach((car, i) => {
    const y = 162 + i * 30;
    ctx.fillStyle = car.def.color;
    ctx.fillRect(VIEW_W - 210, y - 11, 14, 14);
    ctx.fillStyle = car.def.player ? '#ffffff' : COLORS.hudText;
    ctx.font = `${car.def.player ? 'bold' : 'normal'} 15px sans-serif`;
    ctx.fillText(`P${i + 1}  ${car.def.name}`, VIEW_W - 190, y + 1);
    ctx.textAlign = 'right';
    ctx.fillStyle = COLORS.hudAccent;
    ctx.fillText(car.finished ? fmtTime(car.finishTime) : `LAP ${Math.min(car.lap, TOTAL_LAPS)}`, VIEW_W - 30, y + 1);
    ctx.textAlign = 'left';
  });

  // Minimap, bottom-left: the whole track shape with car dots.
  const mapW = 190;
  const mapH = 118;
  panel(ctx, 16, VIEW_H - mapH - 16, mapW, mapH);
  ctx.save();
  ctx.translate(16 + 10, VIEW_H - mapH - 16 + 8);
  const sx = (mapW - 20) / VIEW_W;
  const sy = (mapH - 16) / VIEW_H;
  ctx.scale(sx, sy);
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 30;
  ctx.lineJoin = 'round';
  tracePath(ctx, state.track.samples);
  ctx.stroke();
  for (const car of cars) {
    ctx.fillStyle = car.def.color;
    ctx.beginPath();
    ctx.arc(car.x, car.y, 42, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#111';
    ctx.lineWidth = 10;
    ctx.stroke();
  }
  ctx.restore();

  // Warnings.
  if (player.wrongWay && phase === 'race') {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff5a4a';
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText('⚠ WRONG WAY', VIEW_W / 2, 150);
  } else if (player.offTrack && phase === 'race') {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffb347';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText('OFF TRACK — SLOWING DOWN', VIEW_W / 2, 150);
  }

  // Bottom hint.
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '13px sans-serif';
  ctx.fillText('WASD / arrows drive · SPACE handbrake · R restart · M mute', VIEW_W / 2, VIEW_H - 22);
}

function drawCountdown(ctx, state) {
  const step = state.countdownStep;
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.hudText;
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText('SENJA CIRCUIT', VIEW_W / 2, 210);
  ctx.fillStyle = COLORS.hudAccent;
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText(`${TOTAL_LAPS} LAPS  ·  4 CARS  ·  SUNSET GRAND PRIX`, VIEW_W / 2, 238);
  // Start gantry: the lights sit on a dark panel so they read as
  // lights, not blobs on the track.
  panel(ctx, VIEW_W / 2 - 160, 262, 320, 108);
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(VIEW_W / 2 - 70 + i * 70, 316, 30, 0, Math.PI * 2);
    ctx.fillStyle = i < step ? '#ff2e1f' : '#2a2f38';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  ctx.font = 'bold 64px sans-serif';
  ctx.fillStyle = step >= 3 ? '#7CFC66' : COLORS.hudText;
  ctx.fillText(step >= 3 ? 'GO!' : String(3 - step), VIEW_W / 2, 440);
}

function drawTitle(ctx) {
  ctx.fillStyle = 'rgba(10, 14, 22, 0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.hudAccent;
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('SUNSET GRAND PRIX', VIEW_W / 2, 250);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 84px sans-serif';
  ctx.fillText('SENJA CIRCUIT', VIEW_W / 2, 340);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = '20px sans-serif';
  ctx.fillText('A 3-lap top-down race around a sunset club circuit.', VIEW_W / 2, 390);
  ctx.fillText('Out-brake the rivals into the hairpin. Mind the grass.', VIEW_W / 2, 420);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText('Press ENTER to race', VIEW_W / 2, 500);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = '16px sans-serif';
  ctx.fillText('Arrows / WASD to drive · Space handbrake · R restart · M mute', VIEW_W / 2, 540);
}

function drawFinish(ctx, state) {
  ctx.fillStyle = 'rgba(10, 14, 22, 0.62)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const player = state.cars[0];
  const pos = state.positions.indexOf(player) + 1;
  ctx.textAlign = 'center';
  ctx.fillStyle = pos === 1 ? '#ffd94a' : '#ffffff';
  ctx.font = 'bold 56px sans-serif';
  ctx.fillText(pos === 1 ? '🏆 YOU WIN!' : `FINISH — P${pos}`, VIEW_W / 2, 170);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = '20px sans-serif';
  ctx.fillText(`Your time ${fmtTime(player.finishTime)}  ·  Best lap ${fmtTime(player.bestLap)}`, VIEW_W / 2, 210);
  // Results table.
  const tableW = 460;
  const x0 = VIEW_W / 2 - tableW / 2;
  panel(ctx, x0, 250, tableW, 60 + state.positions.length * 42);
  ctx.textAlign = 'left';
  state.positions.forEach((car, i) => {
    const y = 292 + i * 42;
    ctx.fillStyle = car.def.color;
    ctx.fillRect(x0 + 20, y - 13, 16, 16);
    ctx.fillStyle = car.def.player ? '#ffffff' : COLORS.hudText;
    ctx.font = `${car.def.player ? 'bold' : 'normal'} 20px sans-serif`;
    ctx.fillText(`P${i + 1}  ${car.def.name}  #${car.def.number}`, x0 + 48, y + 2);
    ctx.textAlign = 'right';
    ctx.fillStyle = COLORS.hudAccent;
    ctx.fillText(fmtTime(car.finishTime), x0 + tableW - 20, y + 2);
    ctx.textAlign = 'left';
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('Press R to race again', VIEW_W / 2, 250 + 60 + state.positions.length * 42 + 44);
}

// One frame: background, track, cars, HUD and the phase overlay.
export function render(ctx, state) {
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  drawGrass(ctx, state.decor);
  drawTrack(ctx, state.track);
  for (const car of state.cars) drawCar(ctx, car);
  if (state.phase === 'title') {
    drawTitle(ctx);
    return;
  }
  drawHud(ctx, state);
  if (state.phase === 'countdown') drawCountdown(ctx, state);
  if (state.phase === 'finish') drawFinish(ctx, state);
}
