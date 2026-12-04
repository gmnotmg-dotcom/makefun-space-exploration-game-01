// Drawing only: the star system, the ship, the HUD with its resource figures, the discovery
// log, and the title / paused / end screens. It never touches the rules. The playfield is a
// fixed 1280x720 logical area, scaled to the window.

import { FIELD, FLARE_RADIUS, FONT, HUD_H, LOG_W, OUTPOST, PALETTE, PLAY, SHIP, STAR } from './config.js';
import { TOTAL_TARGETS } from './world.js';

export const SCREEN_TITLE = 0;
export const SCREEN_PLAY = 1;
export const SCREEN_PAUSED = 2;
export const SCREEN_OVER = 3;

function clamp(v, lo, hi) {
  return Math.min(hi, Math.max(lo, v));
}

function wrapText(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line === '' ? word : `${line} ${word}`;
    if (ctx.measureText(test).width > maxWidth && line !== '') {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line !== '') lines.push(line);
  return lines;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = canvas.clientWidth || FIELD.width;
    const h = canvas.clientHeight || FIELD.height;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  window.addEventListener('resize', resize);
  resize();

  function begin() {
    const scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
    const ox = (canvas.width - FIELD.width * scale) / 2;
    const oy = (canvas.height - FIELD.height * scale) / 2;
    ctx.setTransform(scale, 0, 0, scale, ox, oy);
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(-ox / scale, -oy / scale, canvas.width / scale, canvas.height / scale);
  }

  function drawBackground(elapsed, stars) {
    // Two faint nebulae, fixed in the sky.
    const neb = (x, y, r, color) => {
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, color);
      g.addColorStop(1, 'rgba(5,7,15,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    };
    neb(180, 160, 260, 'rgba(64,80,160,0.20)');
    neb(980, 560, 300, 'rgba(140,60,120,0.14)');
    neb(760, 120, 200, 'rgba(40,120,110,0.12)');
    for (const s of stars) {
      const a = 0.35 + 0.65 * Math.abs(Math.sin(elapsed * 0.8 + s.tw));
      ctx.globalAlpha = a;
      ctx.fillStyle = '#dfe8ff';
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawStar(state) {
    const flaring = state.flare > 0;
    const glow = ctx.createRadialGradient(STAR.x, STAR.y, 0, STAR.x, STAR.y, STAR.r * 4.2);
    glow.addColorStop(0, flaring ? 'rgba(255,120,60,0.55)' : 'rgba(255,190,90,0.45)');
    glow.addColorStop(1, 'rgba(255,190,90,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(STAR.x, STAR.y, STAR.r * 4.2, 0, Math.PI * 2);
    ctx.fill();
    const core = ctx.createRadialGradient(STAR.x - 8, STAR.y - 8, 2, STAR.x, STAR.y, STAR.r);
    core.addColorStop(0, '#fff6d8');
    core.addColorStop(0.55, '#ffcf6e');
    core.addColorStop(1, '#ff8a3c');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(STAR.x, STAR.y, STAR.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `600 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('VIREO', STAR.x, STAR.y + STAR.r + 18);
    if (flaring) {
      ctx.strokeStyle = 'rgba(229,83,75,0.7)';
      ctx.setLineDash([6, 6]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(STAR.x, STAR.y, STAR.r + FLARE_RADIUS + 40, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = PALETTE.danger;
      ctx.font = `700 13px ${FONT}`;
      ctx.fillText('SOLAR FLARE — KEEP CLEAR', STAR.x, STAR.y - STAR.r - 14);
    }
  }

  function drawPlanet(world, p) {
    const pos = world.planetPos(p);
    const d = p.def;
    ctx.strokeStyle = 'rgba(139,150,173,0.25)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(STAR.x, STAR.y, d.orbit, 0, Math.PI * 2);
    ctx.stroke();
    if (d.ring) {
      ctx.strokeStyle = 'rgba(232,237,245,0.45)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(pos.x, pos.y, d.r + 10, (d.r + 10) * 0.32, -0.4, 0, Math.PI * 2);
      ctx.stroke();
    }
    const g = ctx.createRadialGradient(pos.x - d.r * 0.35, pos.y - d.r * 0.35, 1, pos.x, pos.y, d.r);
    g.addColorStop(0, d.color);
    g.addColorStop(1, '#10141f');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, d.r, 0, Math.PI * 2);
    ctx.fill();
    // Surface marks.
    ctx.fillStyle = 'rgba(5,7,15,0.35)';
    ctx.beginPath();
    ctx.arc(pos.x + d.r * 0.3, pos.y + d.r * 0.25, d.r * 0.22, 0, Math.PI * 2);
    ctx.arc(pos.x - d.r * 0.35, pos.y - d.r * 0.1, d.r * 0.16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = p.surveyed ? '#7ddc8a' : PALETTE.text;
    ctx.font = `700 12px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(p.surveyed ? `✓ ${d.name}` : d.name, pos.x, pos.y - d.r - 8);
    if (!p.surveyed) {
      ctx.fillStyle = PALETTE.data;
      ctx.font = `700 11px ${FONT}`;
      ctx.fillText('● UNSURVEYED', pos.x, pos.y + d.r + 16);
    }
  }

  function drawAnomaly(a) {
    const d = a.def;
    if (d.kind === 'derelict') {
      ctx.strokeStyle = '#9aa7c2';
      ctx.lineWidth = 2;
      ctx.strokeRect(a.x - 12, a.y - 5, 24, 10);
      ctx.beginPath();
      ctx.moveTo(a.x - 12, a.y);
      ctx.lineTo(a.x - 20, a.y - 8);
      ctx.moveTo(a.x - 12, a.y);
      ctx.lineTo(a.x - 20, a.y + 8);
      ctx.moveTo(a.x + 12, a.y);
      ctx.lineTo(a.x + 20, a.y - 6);
      ctx.moveTo(a.x + 12, a.y);
      ctx.lineTo(a.x + 20, a.y + 6);
      ctx.stroke();
      ctx.fillStyle = '#c8d2e8';
      ctx.beginPath();
      ctx.arc(a.x, a.y, 2.5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Comet: bright head, fading tail.
      const tail = ctx.createLinearGradient(a.x, a.y, a.x - 46, a.y + 22);
      tail.addColorStop(0, 'rgba(188,216,238,0.8)');
      tail.addColorStop(1, 'rgba(188,216,238,0)');
      ctx.strokeStyle = tail;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(a.x - 46, a.y + 22);
      ctx.stroke();
      ctx.fillStyle = '#eaf4ff';
      ctx.beginPath();
      ctx.arc(a.x, a.y, d.r * 0.7, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = a.surveyed ? '#7ddc8a' : PALETTE.text;
    ctx.font = `700 12px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(a.surveyed ? `✓ ${d.name}` : d.name, a.x, a.y - d.r - 10);
    if (!a.surveyed) {
      ctx.fillStyle = PALETTE.data;
      ctx.font = `700 11px ${FONT}`;
      ctx.fillText('● UNSURVEYED', a.x, a.y + d.r + 16);
    }
  }

  function drawRocks(world) {
    for (const r of world.state.rocks) {
      if (r.mined) continue;
      const pos = world.rockPos(r);
      ctx.fillStyle = '#8d97ab';
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, r.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(5,7,15,0.4)';
      ctx.beginPath();
      ctx.arc(pos.x - r.r * 0.25, pos.y - r.r * 0.2, r.r * 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawOutpost() {
    ctx.strokeStyle = '#8fb8ff';
    ctx.lineWidth = 2;
    ctx.strokeRect(OUTPOST.x - 11, OUTPOST.y - 11, 22, 22);
    ctx.beginPath();
    ctx.arc(OUTPOST.x, OUTPOST.y, 18, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#8fb8ff';
    ctx.beginPath();
    ctx.arc(OUTPOST.x, OUTPOST.y, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 12px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(OUTPOST.name, OUTPOST.x + 8, OUTPOST.y + 34);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `11px ${FONT}`;
    ctx.fillText('Hold E here: 5 ORE → 40 FUEL', OUTPOST.x + 8, OUTPOST.y + 48);
  }

  function drawShip(state) {
    const s = state.ship;
    const blink = s.invulnerable > 0 && Math.floor(state.elapsed * 10) % 2 === 0;
    if (blink) return;
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(s.angle);
    if (state.thrusting) {
      const flick = 10 + Math.random() * 8;
      ctx.fillStyle = '#ffb347';
      ctx.beginPath();
      ctx.moveTo(-10, -5);
      ctx.lineTo(-10 - flick, 0);
      ctx.lineTo(-10, 5);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#e8edf5';
    ctx.beginPath();
    ctx.moveTo(15, 0);
    ctx.lineTo(-10, -9);
    ctx.lineTo(-5, 0);
    ctx.lineTo(-10, 9);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#5ec8f2';
    ctx.beginPath();
    ctx.arc(2, 0, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = PALETTE.accent;
    ctx.font = `700 11px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('KESTREL-7', s.x, s.y - 20);
  }

  function drawWaypoint(state) {
    const w = state.waypoint;
    if (w === null) return;
    ctx.strokeStyle = PALETTE.waypoint;
    ctx.setLineDash([5, 5]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(state.ship.x, state.ship.y);
    ctx.lineTo(w.x, w.y);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(w.x, w.y, 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = PALETTE.waypoint;
    ctx.beginPath();
    ctx.arc(w.x, w.y, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawScan(state) {
    if (state.scanTarget === null || state.scanProgress <= 0) return;
    const s = state.ship;
    ctx.strokeStyle = PALETTE.data;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(s.x, s.y, 26, -Math.PI / 2, -Math.PI / 2 + state.scanProgress * Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = PALETTE.data;
    ctx.font = `700 12px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(state.scanLabel, s.x, s.y - 34);
  }

  function bar(x, y, w, h, frac, color, label, value) {
    ctx.fillStyle = 'rgba(5,7,15,0.6)';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w * clamp(frac, 0, 1), h);
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, w, h);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 12px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(label, x, y - 6);
    ctx.textAlign = 'right';
    ctx.fillText(value, x + w, y - 6);
  }

  function drawHud(state) {
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(0, 0, FIELD.width, HUD_H);
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, HUD_H + 0.5);
    ctx.lineTo(FIELD.width, HUD_H + 0.5);
    ctx.stroke();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 17px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText('STARFALL SURVEY', 14, 24);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `12px ${FONT}`;
    ctx.fillText('KESTREL-7 · VIREO SYSTEM', 14, 42);

    bar(218, 30, 110, 10, state.fuel / SHIP.fuelMax, PALETTE.fuel, 'FUEL', `${Math.ceil(state.fuel)}`);
    bar(348, 30, 110, 10, state.hull / SHIP.hullMax, state.hull < 30 ? PALETTE.danger : PALETTE.hull, 'HULL', `${Math.ceil(state.hull)}`);

    const chip = (x, label, value, color) => {
      ctx.fillStyle = color;
      ctx.font = `800 15px ${FONT}`;
      ctx.textAlign = 'left';
      ctx.fillText(String(value), x, 26);
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `11px ${FONT}`;
      ctx.fillText(label, x, 42);
    };
    chip(492, 'DATA', state.data, PALETTE.data);
    chip(566, 'HE-3', state.he3, PALETTE.he3);
    chip(640, 'ORE', state.ore, PALETTE.ore);
    chip(714, 'BIO', state.bio, PALETTE.bio);

    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 15px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(`SURVEY ${state.surveyed}/${TOTAL_TARGETS}`, 800, 26);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `11px ${FONT}`;
    ctx.fillText(`TIME ${Math.floor(state.elapsed / 60)}:${String(Math.floor(state.elapsed % 60)).padStart(2, '0')}`, 800, 42);

    ctx.fillStyle = PALETTE.muted;
    ctx.font = `12px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.fillText(state.surveyed >= TOTAL_TARGETS ? 'Survey complete!' : 'Scan all 6 planets + 2 anomalies', FIELD.width - 14, 42);
  }

  function drawLog(state) {
    const x = FIELD.width - LOG_W;
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(x, HUD_H, LOG_W, FIELD.height - HUD_H);
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.beginPath();
    ctx.moveTo(x + 0.5, HUD_H);
    ctx.lineTo(x + 0.5, FIELD.height);
    ctx.stroke();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 14px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText('DISCOVERY LOG', x + 12, HUD_H + 24);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `11px ${FONT}`;
    ctx.fillText(`${state.surveyed} of ${TOTAL_TARGETS} targets charted`, x + 12, HUD_H + 42);
    let y = HUD_H + 66;
    ctx.textAlign = 'left';
    for (const entry of state.log) {
      const t = `T+${Math.floor(entry.t / 60)}:${String(Math.floor(entry.t % 60)).padStart(2, '0')}`;
      ctx.fillStyle = PALETTE.data;
      ctx.font = `700 12px ${FONT}`;
      ctx.fillText(`${t}  ${entry.title}`, x + 12, y);
      y += 16;
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `12px ${FONT}`;
      for (const line of wrapText(ctx, entry.body, LOG_W - 24)) {
        ctx.fillText(line, x + 12, y);
        y += 15;
      }
      y += 10;
      if (y > FIELD.height - 100) break;
    }
    if (state.log.length === 0) {
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `12px ${FONT}`;
      ctx.fillText('Nothing found yet.', x + 12, y);
    }
    // Controls, pinned to the bottom of the log column.
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.beginPath();
    ctx.moveTo(x + 12, FIELD.height - 82);
    ctx.lineTo(FIELD.width - 12, FIELD.height - 82);
    ctx.stroke();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 12px ${FONT}`;
    ctx.fillText('CONTROLS', x + 12, FIELD.height - 62);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `12px ${FONT}`;
    ctx.fillText('WASD / arrows — thrust', x + 12, FIELD.height - 44);
    ctx.fillText('Click — set course', x + 12, FIELD.height - 28);
    ctx.fillText('Hold E — scan / mine / refuel', x + 12, FIELD.height - 12);
  }

  function panel(cx, cy, w, h) {
    ctx.fillStyle = 'rgba(5,7,15,0.82)';
    ctx.fillRect(cx - w / 2, cy - h / 2, w, h);
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(cx - w / 2 + 0.5, cy - h / 2 + 0.5, w, h);
  }

  function drawTitle(state, best) {
    ctx.fillStyle = 'rgba(5,7,15,0.55)';
    ctx.fillRect(0, HUD_H, PLAY.w, PLAY.h);
    panel(PLAY.w / 2, 340, 640, 330);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.data;
    ctx.font = `800 46px ${FONT}`;
    ctx.fillText('STARFALL SURVEY', PLAY.w / 2, 268);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `20px ${FONT}`;
    ctx.fillText('Chart the uncharted Vireo system aboard Kestrel-7', PLAY.w / 2, 302);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `15px ${FONT}`;
    ctx.fillText('Fly to each planet and anomaly, hold E to scan it, mine the belt for ore,', PLAY.w / 2, 344);
    ctx.fillText('and mind your fuel and hull — the star burns, and the belt bites.', PLAY.w / 2, 366);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 16px ${FONT}`;
    ctx.fillText('WASD / arrows — thrust      Click — set course      Hold E — scan / mine / refuel', PLAY.w / 2, 408);
    ctx.fillStyle = PALETTE.data;
    ctx.font = `800 19px ${FONT}`;
    ctx.fillText('Press SPACE or click to launch', PLAY.w / 2, 452);
    if (best > 0) {
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `14px ${FONT}`;
      ctx.fillText(`Best survey score: ${best}`, PLAY.w / 2, 482);
    }
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(5,7,15,0.6)';
    ctx.fillRect(0, HUD_H, PLAY.w, PLAY.h);
    panel(PLAY.w / 2, 360, 420, 130);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 30px ${FONT}`;
    ctx.fillText('PAUSED', PLAY.w / 2, 352);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `15px ${FONT}`;
    ctx.fillText('Press P or Space to keep flying', PLAY.w / 2, 386);
  }

  function drawOver(state, best) {
    const win = state.over === 'win';
    ctx.fillStyle = 'rgba(5,7,15,0.6)';
    ctx.fillRect(0, HUD_H, PLAY.w, PLAY.h);
    panel(PLAY.w / 2, 360, 620, 300);
    ctx.textAlign = 'center';
    ctx.fillStyle = win ? '#7ddc8a' : PALETTE.danger;
    ctx.font = `800 38px ${FONT}`;
    ctx.fillText(win ? 'SURVEY COMPLETE' : state.over === 'fuel' ? 'OUT OF FUEL' : 'HULL LOST', PLAY.w / 2, 286);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `18px ${FONT}`;
    ctx.fillText(
      win ? 'All eight targets charted. The Vireo system is mapped — Kestrel-7 comes home a hero.'
        : state.over === 'fuel' ? 'The tanks ran dry. Kestrel-7 drifts, silent, among the stars she came to map.'
        : 'The hull gave out. Kestrel-7 broke apart in the dark.',
      PLAY.w / 2, 322,
    );
    ctx.fillStyle = PALETTE.data;
    ctx.font = `800 26px ${FONT}`;
    ctx.fillText(`SCORE  ${state.score}`, PLAY.w / 2, 372);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `15px ${FONT}`;
    const mins = Math.floor(state.elapsed / 60);
    const secs = String(Math.floor(state.elapsed % 60)).padStart(2, '0');
    ctx.fillText(
      `Surveyed ${state.surveyed}/${TOTAL_TARGETS}  ·  DATA ${state.data}  ·  HE-3 ${state.he3}  ·  ORE ${state.ore}  ·  BIO ${state.bio}  ·  Time ${mins}:${secs}`,
      PLAY.w / 2, 404,
    );
    if (state.score >= best && state.score > 0) {
      ctx.fillStyle = PALETTE.data;
      ctx.font = `700 15px ${FONT}`;
      ctx.fillText('New best score!', PLAY.w / 2, 434);
    } else if (best > 0) {
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `14px ${FONT}`;
      ctx.fillText(`Best score: ${best}`, PLAY.w / 2, 434);
    }
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 16px ${FONT}`;
    ctx.fillText('Press SPACE or click to fly again', PLAY.w / 2, 470);
  }

  function drawHint(world, state) {
    const next = world.nextTargetPos();
    if (next === null || state.over !== null) return;
    const s = state.ship;
    const dx = next.x - s.x;
    const dy = next.y - s.y;
    const d = Math.hypot(dx, dy);
    if (d < 30) return;
    const ax = s.x + (dx / d) * 34;
    const ay = s.y + (dy / d) * 34;
    ctx.strokeStyle = 'rgba(242,201,76,0.8)';
    ctx.fillStyle = 'rgba(242,201,76,0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(ax + (dx / d) * 10 - (dy / d) * 5, ay + (dy / d) * 10 + (dx / d) * 5);
    ctx.lineTo(ax + (dx / d) * 10 + (dy / d) * 5, ay + (dy / d) * 10 - (dx / d) * 5);
    ctx.closePath();
    ctx.fill();
  }

  function draw(world, screen, best) {
    const state = world.state;
    begin();
    drawBackground(state.elapsed, state.stars);
    drawStar(state);
    for (const p of state.planets) drawPlanet(world, p);
    for (const a of state.anomalies) drawAnomaly(a);
    drawRocks(world);
    drawOutpost();
    drawWaypoint(state);
    drawShip(state);
    drawScan(state);
    drawHint(world, state);
    drawHud(state);
    drawLog(state);
    if (screen === SCREEN_TITLE) drawTitle(state, best);
    else if (screen === SCREEN_PAUSED) drawPaused();
    else if (screen === SCREEN_OVER) drawOver(state, best);
  }

  return { draw, resize };
}
