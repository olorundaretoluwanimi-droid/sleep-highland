// A Highland inn at the head of Glen Coe, January 1895: the moor and the Buachaille outside, the lamp window, the kitchen with its peat fire and box beds,
// the little room under the eaves, the stable. Each set: export function X(E) → { S, update(t), post(), grade() }. E.view picks the camera; E.T0/E.dur place the shot.
// E.loop: every motion repeats exactly every 60 s (the ambience loop).
import * as THREE from 'three';
import { sheet, skyPanel } from './paper.js';
import { stage, aim } from './stage.js';
import { mulberry, lerp, TAU, ss, seg, eio, vnoise, clamp } from './lib.js';
import { PAPER, BASE, tint, cut, peaks } from './world.js';
import { glowDisc, band } from './shots.js';

const L = 60;
const per = (t, n) => Math.sin(TAU * n * t / L);
const flick = (t, loop) => loop ? 1 + .02 * per(t, 23) * per(t, 9) + .012 * per(t, 41) : 1 + .025 * (vnoise(t * 2.1) - .5) + .015 * Math.sin(t * 2.3) * Math.sin(t * 1.1);
const peatK = (t, loop) => loop ? 1 + .05 * per(t, 3) * per(t, 7) + .03 * per(t, 13) : 1 + .07 * (vnoise(t * .7) - .5) + .035 * Math.sin(t * 1.3);   // peat glows and breathes, it doesn't crackle
const cam = (V, view, k, t, S, still) => { const v = V[view]; const p = v[0].map((a, i) => lerp(a, v[1][i], eio(k))); aim(S.cam, p, t, { hand: still ? 0 : .0003, handF: .18 }); return p[2] - p[5]; };
const glowMat = m => m.material.userData.u.uGlowLit;
const mixTint = (m, a, b, k) => m.material.color.set(a).lerp(new THREE.Color(b), clamp(k)).multiplyScalar(1 / BASE);
const TARTAN = ['#7a2a26', '#1e3a2e', '#7a2a26', '#2a3050', '#c8b890'];   // red, green, red, navy, a thin cream line
function check(x, x0, y0, w, h, s = .004, cols = TARTAN) { x.save(); x.beginPath(); x.rect(x0, y0, w, h); x.clip();
  for (let i = 0; i * s < w; i++) { x.fillStyle = cols[i % cols.length]; x.fillRect(x0 + i * s, y0, s, h); }
  x.globalAlpha = .5; for (let j = 0; j * s < h; j++) { x.fillStyle = cols[(j + 1) % cols.length]; x.fillRect(x0, y0 + j * s, w, s * .6); } x.restore(); }

// falling snow: round flakes on a tall periodic sheet; P / v divides 60 s so the loop is seamless; a slow sideways sway
function snow(S, U, o) {
  const P = .3, W = o.w ?? 1.0;
  const m = S.add(sheet({ U, w: W, h: P * 2.2, x: o.x || 0, z: o.z, trans: o.trans ?? .7, shadow: false, recv: false, ppm: o.ppm ?? 2600, finish: { grain: false, rim: 0, under: 0 },
    draw: x => { x.fillStyle = PAPER; const R = mulberry(o.seed);
      for (let i = 0; i < o.n; i++) { const u = (R() - .5) * W, y0 = (R() - .5) * P, r = o.r * (.6 + R() * .8);
        for (const dy of [-P, 0, P]) { x.beginPath(); x.arc(u, y0 + dy, r, 0, TAU); x.fill(); } } } }));
  return { m, set(t, k) { m.position.y = (o.y0 ?? .02) + P / 2 - ((t * o.v + o.seed * .05) % P); m.position.x = (o.x || 0) + o.sway * per(t, 2) + o.sway * .5 * per(t, 5); m.visible = k > .02; tint(m, o.col, o.k * k); } };
}
const SNOWS = (S, U, zs) => [snow(S, U, { z: zs[0], seed: 3, n: 1100, r: .0007, v: .01, sway: .002, col: '#d4dcf0', k: .8 }),
  snow(S, U, { z: zs[1], seed: 7, n: 420, r: .0012, v: .015, sway: .003, col: '#dce2f4', k: .75 }),
  snow(S, U, { z: zs[2], seed: 11, n: 80, r: .0024, v: .02, sway: .005, col: '#c4cce6', k: .55, trans: .5 })];
const winSnow = (S, U, x, y, w, seed) => snow(S, U, { z: -.122, seed, n: Math.round(900 * w), r: .001, v: .015, sway: .003, col: '#d4dcf0', k: .85, w, x, y0: y });

// ——— people: one cut-paper outline each, no faces; they face left unless flipped ———
// who: els (bun, shawl, long skirt), cat (hair pinned up high), hugh (white beard, tall), rob (flat cap, broad), boy (tousled, small)
export function folk(x, px, py, h, o = {}) {
  const s = h / .1; x.save(); x.translate(px, py); x.scale(s * (o.flip ? -1 : 1), s); x.fillStyle = PAPER; x.strokeStyle = PAPER; x.lineCap = 'round'; x.lineJoin = 'round';
  const who = o.who || 'els', sit = o.pose === 'sit', woman = who === 'els' || who === 'cat';
  const hx = o.tilt ? -.004 : 0, hy = (sit ? .072 : .09) - (o.tilt ? .004 : 0);
  x.save(); x.translate(hx, hy); x.rotate(o.tilt || 0);
  x.beginPath(); x.ellipse(0, 0, .0078, .0088, 0, 0, TAU); x.fill();
  if (who === 'els') { x.beginPath(); x.ellipse(.0085, .002, .0045, .004, 0, 0, TAU); x.fill(); }
  if (who === 'cat') { x.beginPath(); x.ellipse(.004, .0085, .005, .0038, .4, 0, TAU); x.fill(); }
  if (who === 'hugh') { x.beginPath(); x.moveTo(-.0075, -.002); x.quadraticCurveTo(-.007, -.016, -.001, -.017); x.lineTo(.004, -.006); x.closePath(); x.fill();
    if (o.hat) { x.fillRect(-.013, .005, .026, .0025); x.beginPath(); x.ellipse(0, .008, .008, .0055, 0, Math.PI, 0, true); x.fill(); } }
  if (who === 'rob') { x.beginPath(); x.ellipse(-.002, .006, .0095, .004, -.12, 0, TAU); x.fill(); x.fillRect(-.013, .004, .008, .002); }
  if (who === 'boy') for (let k = 0; k < 5; k++) { x.beginPath(); x.ellipse(-.005 + k * .0025, .008, .0016, .0028, (k - 2) * .3, 0, TAU); x.fill(); }
  x.restore();
  if (sit) {
    x.beginPath(); x.moveTo(-.01, .066); x.quadraticCurveTo(.012, .064, .016, .04); x.lineTo(.016, .028); x.lineTo(-.03, .026);   // back, seat, thighs forward
    if (woman) { x.lineTo(-.034, .0); x.lineTo(.0, .0); x.lineTo(.012, .026); } else { x.lineTo(-.03, .0); x.lineTo(-.022, .0); x.lineTo(-.022, .02); x.lineTo(.0, .022); }
    x.quadraticCurveTo(-.014, .04, -.012, .055); x.closePath(); x.fill();
    if (o.arm === 'knit') { x.lineWidth = .004; x.beginPath(); x.moveTo(-.008, .058); x.lineTo(-.022, .036); x.lineTo(-.028, .034); x.stroke(); x.lineWidth = .0009; x.beginPath(); x.moveTo(-.034, .044); x.lineTo(-.02, .03); x.moveTo(-.03, .046); x.lineTo(-.024, .028); x.stroke(); }
    if (o.arm === 'pipe') { x.lineWidth = .004; x.beginPath(); x.moveTo(-.006, .06); x.lineTo(-.016, .052); x.lineTo(-.009, .066); x.stroke(); x.lineWidth = .0012; x.beginPath(); x.moveTo(-.007, .07); x.lineTo(-.017, .066); x.stroke(); x.fillRect(-.02, .066, .004, .004); }
    if (o.arm === 'cup') { x.lineWidth = .004; x.beginPath(); x.moveTo(-.008, .058); x.lineTo(-.02, .04); x.lineTo(-.026, .046); x.stroke(); x.fillRect(-.03, .044, .006, .006); }
  } else {
    if (woman) { x.beginPath(); x.moveTo(-.009, .08); x.lineTo(.009, .08); x.lineTo(.014, .055); x.lineTo(.02, .0); x.lineTo(-.02, .0); x.lineTo(-.014, .055); x.closePath(); x.fill();
      x.beginPath(); x.moveTo(-.011, .082); x.lineTo(.011, .082); x.lineTo(.017, .058); x.lineTo(-.017, .058); x.closePath(); x.fill(); }   // the shawl over her shoulders
    else { x.beginPath(); x.moveTo(-.01, .08); x.lineTo(.01, .08); x.lineTo(.015, .03); x.lineTo(-.015, .03); x.closePath(); x.fill(); x.fillRect(-.011, 0, .007, .032); x.fillRect(.004, 0, .007, .032); }
    x.lineWidth = .0045;
    if (o.arm === 'pour') { x.beginPath(); x.moveTo(-.007, .074); x.lineTo(-.02, .056); x.lineTo(-.03, .056); x.stroke(); x.beginPath(); x.ellipse(-.036, .056, .007, .0055, 0, 0, TAU); x.fill(); x.beginPath(); x.moveTo(-.042, .058); x.lineTo(-.05, .052); x.lineTo(-.049, .05); x.lineTo(-.04, .054); x.fill(); }
    else if (o.arm === 'trim') { x.beginPath(); x.moveTo(-.007, .074); x.lineTo(-.02, .066); x.lineTo(-.028, .072); x.stroke(); }
    else if (o.arm === 'lantern') { x.beginPath(); x.moveTo(-.007, .074); x.lineTo(-.014, .05); x.lineTo(-.018, .046); x.stroke(); x.fillRect(-.0215, .03, .007, .01); x.fillRect(-.019, .04, .002, .006); }
    else { x.beginPath(); x.moveTo(-.007, .074); x.lineTo(-.011, .046); x.stroke(); x.beginPath(); x.moveTo(.007, .074); x.lineTo(.011, .046); x.stroke(); }
  }
  x.restore();
}
// a Highland pony in profile, facing left; head a little down
function pony(x, px, py, s) {
  x.save(); x.translate(px, py); x.scale(s, s); x.fillStyle = PAPER; x.strokeStyle = PAPER; x.lineCap = 'round';
  x.beginPath(); x.ellipse(0, .034, .031, .0155, 0, 0, TAU); x.fill();
  x.beginPath(); x.moveTo(-.016, .044); x.quadraticCurveTo(-.03, .06, -.04, .062); x.lineTo(-.054, .048); x.lineTo(-.05, .043); x.lineTo(-.04, .05); x.quadraticCurveTo(-.03, .04, -.024, .028); x.closePath(); x.fill();   // neck + head
  x.beginPath(); x.ellipse(-.051, .046, .006, .0045, .5, 0, TAU); x.fill();   // muzzle
  x.beginPath(); x.moveTo(-.04, .061); x.lineTo(-.038, .068); x.lineTo(-.036, .061); x.fill();   // ear
  x.lineWidth = .003; x.beginPath(); for (let k = 0; k <= 10; k++) { const u = -.038 + k * .002; x.lineTo(u, .062 - k * .0016 + .0015 * Math.sin(k * 2)); } x.stroke();   // mane
  for (const [u, d] of [[-.022, 0], [-.014, .001], [.016, 0], [.024, .001]]) { x.fillRect(u - .003, .0, .006, .024); x.beginPath(); x.ellipse(u, .002 + d, .0042, .0024, 0, 0, TAU); x.fill(); }   // legs, feathered hooves
  x.lineWidth = .005; x.beginPath(); x.moveTo(.029, .04); x.quadraticCurveTo(.037, .03, .034, .008); x.stroke();
  x.restore();
}

// ——— the moor: the Buachaille, the flat white moor, the inn with its lamp, the old road; the cart; far off, the new railway ———
const GY = -.06, IX = -.14, IW = .17, IH = .04, IR = .028;   // inn: left wall x, width, wall height, roof rise
const IWIN = [[.02, 0], [.05, 1], [.112, 0], [.142, 0]], IUP = [[.03], [.085], [.135]], DOOR = .078;
function innShape(x) {
  x.fillRect(IX, GY, IW, IH);
  x.beginPath(); x.moveTo(IX - .003, GY + IH); x.lineTo(IX + .014, GY + IH + IR); x.lineTo(IX + IW - .014, GY + IH + IR); x.lineTo(IX + IW + .003, GY + IH); x.closePath(); x.fill();
  for (const u of [IX + .008, IX + IW - .02]) x.fillRect(u, GY + IH + IR - .004, .012, .016);   // gable chimneys
  x.fillRect(IX + IW, GY, .065, .024); x.beginPath(); x.moveTo(IX + IW, GY + .024); x.lineTo(IX + IW + .068, GY + .024); x.lineTo(IX + IW + .068, GY + .03); x.lineTo(IX + IW, GY + .038); x.closePath(); x.fill();   // the stable, lean-to roof
}
function innWins(f) { for (const [u, lamp] of IWIN) f(IX + u, GY + .009, .011, .012, lamp ? 'lamp' : 'down'); for (const [u] of IUP) f(IX + u, GY + .027, .009, .008, 'up'); }
function wee(x, g) {   // the little train: engine, tender, three carriages; local frame x along the line, y up from the rail
  const c = x || g; if (x) { x.fillStyle = PAPER; x.fillRect(.008, .0, .016, .006); x.fillRect(.02, .006, .003, .004); x.fillRect(.01, .006, .006, .003); x.fillRect(.0, .0, .007, .005);
    for (let i = 0; i < 3; i++) x.fillRect(-.016 - i * .017, .0, .015, .0065); }
  if (g) g.fillStyle = '#fff'; else x.fillStyle = '#c8a070';
  for (let i = 0; i < 3; i++) for (let k = 0; k < 4; k++) c.fillRect(-.0145 - i * .017 + k * .0036, .0028, .0022, .0022);
  if (g) { g.beginPath(); g.arc(.024, .003, .0015, 0, TAU); g.fill(); }
}
export function moor(E) {
  const loop = !!E.loop, view = E.view;
  const dusk = E.dusk ?? 1;   // 1 = blue four o'clock light, 0 = midnight
  const S = stage({ light: [-.05, -.03, -.1], lightR: .14, lightCol: '#ffc888', key: .5 + .3 * dusk, keyCol: '#c4d0f4', amb: .14 + .1 * dusk, ambCol: '#34447c', floor: .3, keyPos: [-.05, .3, .3], keyTarget: [0, -.03, -.09], keyAngle: 1.0 });
  const { U } = S;
  S.add(skyPanel({ w: 1.1, h: .55, z: -.15, gain: .55 + .45 * dusk, stops: [[0, '#0a1230'], [.55, '#18244c'], [1, '#2c3a68']], stars: 0 }));
  const ben = S.add(sheet({ U, w: 1.0, h: .4, z: -.14, trans: .3, ppm: 2600, draw: x => { x.fillStyle = PAPER;
    peaks(x, { x0: -.5, x1: .5, base: -.035, seed: 4, lw: .0008, list: [[.065, .145, .12], [.17, .08, .1], [-.05, .06, .09], [.3, .05, .12], [-.2, .03, .14]] }); } }));
  const cloud = S.add(sheet({ U, w: 1.2, h: .1, y: .06, z: -.138, trans: .8, shadow: false, ppm: 1800, finish: { grain: false, rim: 0, under: 0 }, draw: x => { x.fillStyle = PAPER; const R = mulberry(6);
    for (let i = 0; i < 40; i++) { const u = -.6 + R() * 1.2; if (Math.abs(u - .065) < .05) continue; x.beginPath(); x.ellipse(u, (R() - .5) * .02, .03 + R() * .04, .006 + R() * .006, 0, 0, TAU); x.fill(); } } }));
  const hills = S.add(sheet({ U, w: 1.1, h: .4, z: -.136, trans: .25, ppm: 2400, draw: x => { x.fillStyle = PAPER; band(x, -.55, .55, u => -.032 + .012 * Math.sin(u * 5 + 2) + .006 * Math.sin(u * 13) - .02 * Math.max(0, Math.cos(u * 3 - .2)), -.2); } }));
  const far = S.add(sheet({ U, w: 1.1, h: .4, z: -.132, trans: .2, ppm: 2800, draw: x => { x.fillStyle = PAPER; band(x, -.55, .55, u => -.036 + .0015 * Math.sin(u * 9), -.2); } }));
  const rail = S.add(sheet({ U, w: 1.1, h: .02, y: -.0335, z: -.129, trans: .1, shadow: false, ppm: 6000, draw: x => { x.fillStyle = PAPER; x.fillRect(-.55, -.0015, 1.1, .0018); for (let u = -.55; u < .55; u += .05) x.fillRect(u, -.0015, .0007, .006); } }));   // the line on its floating bank, telegraph poles
  const train = S.add(sheet({ U, w: .09, h: .02, y: -.032, z: -.1285, trans: .1, glow: 3.0, glowCol: '#ffc46a', ppm: 16000, glowRes: 1, shadow: false, draw: x => wee(x, null), glowDraw: g => { g.fillStyle = '#000'; g.fillRect(-.045, -.01, .09, .02); wee(null, g); } }));
  const puff = S.add(sheet({ U, w: .02, h: .02, z: -.1284, trans: .9, shadow: false, recv: false, ppm: 12000, finish: { grain: false, rim: 0, under: 0 }, draw: c => { c.fillStyle = PAPER; for (let k = 0; k < 5; k++) { c.beginPath(); c.ellipse(.003 * k, .002 * k, .0016 + k * .0006, .0013 + k * .0004, 0, 0, TAU); c.fill(); } } }));
  const near = S.add(sheet({ U, w: 1.1, h: .4, z: -.124, trans: .2, ppm: 3000, draw: x => { x.fillStyle = PAPER; band(x, -.55, .55, u => -.047 + .002 * Math.sin(u * 7 + 1) + .001 * Math.sin(u * 31), -.2);
    cut(x, () => { x.lineWidth = .0006; const R = mulberry(9); for (let i = 0; i < 26; i++) { const u = -.5 + R(), y = -.052 - R() * .03; x.beginPath(); x.ellipse(u, y, .006 + R() * .012, .0007, 0, 0, TAU); x.stroke(); } }); } }));   // drift lines on the moor
  const inn = S.add(sheet({ U, w: .4, h: .16, x: 0, y: GY + .05, z: -.11, trans: .08, glow: 2.6, glowCol: '#ffbf6a', ppm: 6000, glowRes: 1,
    draw: x => { x.translate(0, -(GY + .05)); x.fillStyle = PAPER; innShape(x);
      cut(x, () => { x.lineWidth = .0003; x.beginPath(); x.moveTo(IX, GY + .0205); x.lineTo(IX + IW, GY + .0205); x.stroke(); });
      x.save(); x.fillStyle = '#c8a070'; innWins((u, v, w, h) => x.fillRect(u, v, w, h)); x.fillRect(IX + DOOR, GY, .013, .021); x.restore();
      x.save(); x.fillStyle = '#3a3226'; x.fillRect(IX + IW + .022, GY, .016, .017); x.restore(); },   // the stable door
    glowDraw: g => { g.fillStyle = '#000'; g.fillRect(-.2, -.08, .4, .16); g.translate(0, -(GY + .05)); g.fillStyle = '#fff'; innWins((u, v, w, h, n) => { if (n === 'lamp') g.fillRect(u, v, w, h); }); } }));
  const innGlow2 = S.add(sheet({ U, w: .4, h: .16, x: 0, y: GY + .05, z: -.1099, trans: .5, glow: 2.4, glowCol: '#ffb860', ppm: 3000, glowRes: 1, shadow: false, finish: { grain: false, rim: 0, under: 0 },
    draw: x => { x.translate(0, -(GY + .05)); x.fillStyle = '#c8a070'; innWins((u, v, w, h, n) => { if (n !== 'lamp') x.fillRect(u, v, w, h); }); x.fillRect(IX + DOOR, GY, .013, .021); },
    glowDraw: g => { g.fillStyle = '#000'; g.fillRect(-.2, -.08, .4, .16); g.translate(0, -(GY + .05)); g.fillStyle = '#fff'; innWins((u, v, w, h, n) => { if (n !== 'lamp') g.fillRect(u, v, w, h); }); g.fillRect(IX + DOOR, GY, .013, .021); } }));
  const roofs = S.add(sheet({ U, w: .4, h: .16, x: 0, y: GY + .05, z: -.1085, trans: .15, shadow: false, ppm: 6000, draw: x => { x.translate(0, -(GY + .05)); x.fillStyle = PAPER;
    x.beginPath(); x.moveTo(IX - .005, GY + IH - .001); x.lineTo(IX + .013, GY + IH + IR + .003); x.lineTo(IX + IW - .013, GY + IH + IR + .003); x.lineTo(IX + IW + .005, GY + IH - .001); x.lineTo(IX + IW, GY + IH - .003); x.lineTo(IX + IW - .016, GY + IH + IR - .002); x.lineTo(IX + .016, GY + IH + IR - .002); x.lineTo(IX, GY + IH - .003); x.closePath(); x.fill();
    x.beginPath(); x.moveTo(IX + IW, GY + .039); x.lineTo(IX + IW + .07, GY + .031); x.lineTo(IX + IW + .07, GY + .027); x.lineTo(IX + IW, GY + .035); x.closePath(); x.fill();
    for (const u of [IX + .008, IX + IW - .02]) { x.beginPath(); x.ellipse(u + .006, GY + IH + IR + .012, .0075, .002, 0, 0, TAU); x.fill(); }
    for (const [u] of IWIN) x.fillRect(IX + u - .001, GY + .0085, .013, .0018); } }));   // snow on the roofs, the chimney tops, the sills
  const road = S.add(sheet({ U, w: 1.1, h: .04, y: GY - .006, z: -.112, trans: .1, shadow: false, ppm: 3000, draw: x => { x.fillStyle = PAPER; x.beginPath(); x.moveTo(-.55, .004); for (let u = -.55; u <= .55; u += .01) x.lineTo(u, .002 + .002 * Math.sin(u * 6)); for (let u = .55; u >= -.55; u -= .01) x.lineTo(u, -.004 + .002 * Math.sin(u * 6) - .002 * clamp((u + .1) * 4)); x.closePath(); x.fill(); } }));
  const smoke = [0, 1].map(i => S.add(sheet({ U, w: .02, h: .05, z: -.1095, trans: .9, shadow: false, recv: false, ppm: 9000, finish: { grain: false, rim: 0, under: 0 }, draw: c => { c.fillStyle = PAPER; for (let k = 0; k < 6; k++) { c.beginPath(); c.ellipse(.002 * Math.sin(k), -.02 + k * .008, .003 + k * .0008, .003 + k * .0006, 0, 0, TAU); c.fill(); } } })));
  // the carrier's cart: Morag in the shafts, the high wheel, three figures under plaids, a lantern on its pole
  const cart = S.add(sheet({ U, w: .14, h: .08, z: -.104, trans: .05, glow: 2.6, glowCol: '#ffc070', ppm: 9000, glowRes: 1, draw: x => { x.fillStyle = PAPER; x.strokeStyle = PAPER;
      pony(x, -.035, -.032, .62);
      x.fillRect(-.014, -.012, .05, .012); x.lineWidth = .0015; x.beginPath(); x.moveTo(-.016, -.008); x.lineTo(-.032, -.0); x.stroke();   // cart box, shaft
      x.lineWidth = .0018; x.beginPath(); x.arc(.012, -.02, .012, 0, TAU); x.stroke(); for (let a = 0; a < 6; a++) { x.beginPath(); x.moveTo(.012, -.02); x.lineTo(.012 + .012 * Math.cos(a * 1.05), -.02 + .012 * Math.sin(a * 1.05)); x.stroke(); }
      for (const [u, hh, hat] of [[-.006, .022, 1], [.006, .014, 0], [.018, .019, 2]]) { x.beginPath(); x.ellipse(u, .0, .0065, hh, 0, 0, Math.PI); x.fill(); x.beginPath(); x.arc(u, hh + .002, .0042, 0, TAU); x.fill(); if (hat === 1) x.fillRect(u - .007, hh + .004, .014, .0015); if (hat === 2) { x.beginPath(); x.ellipse(u, hh + .005, .006, .0022, 0, 0, TAU); x.fill(); } }
      x.lineWidth = .001; x.beginPath(); x.moveTo(-.017, -.006); x.lineTo(-.02, .03); x.lineTo(-.026, .03); x.stroke();
      x.save(); x.fillStyle = '#c8a070'; x.fillRect(-.029, .02, .006, .008); x.restore(); },
    glowDraw: g => { g.fillStyle = '#000'; g.fillRect(-.07, -.04, .14, .08); g.fillStyle = '#fff'; g.fillRect(-.029, .02, .006, .008); } }));
  const plaids = S.add(sheet({ U, w: .14, h: .08, z: -.1035, trans: .3, shadow: false, ppm: 9000, draw: x => { for (const [u, hh] of [[-.006, .02], [.006, .012], [.018, .017]]) { x.save(); x.beginPath(); x.ellipse(u, .0, .0062, hh, 0, 0, Math.PI); x.clip(); check(x, u - .007, 0, .014, hh, .0018); x.restore(); } } }));
  const lantern = S.add(glowDisc(.03, '#ffc888'));
  const bank = S.add(sheet({ U, w: 1.1, h: .36, z: -.065, trans: .05, ppm: 3200, draw: x => { x.fillStyle = PAPER; band(x, -.55, .55, u => -.096 + .008 * Math.sin(u * 4 + 1.2) + .003 * Math.sin(u * 17), -.18); } }));
  const heather = S.add(sheet({ U, w: 1.1, h: .36, z: -.063, trans: .05, ppm: 3600, draw: x => { x.fillStyle = PAPER; const R = mulberry(14);
    for (let i = 0; i < 160; i++) { const u = -.55 + R() * 1.1, b = -.096 + .008 * Math.sin(u * 4 + 1.2) + .003 * Math.sin(u * 17) - .004; if (R() < .4 && Math.abs(u + .05) < .12) continue;
      for (let k = 0; k < 5; k++) { x.beginPath(); x.ellipse(u + (k - 2) * .0012, b + .002, .0005, .002 + R() * .002, (k - 2) * .25, 0, TAU); x.fill(); } } } }));   // heather tips through the snow
  const front = S.add(sheet({ U, w: 1.2, h: .36, z: -.035, trans: .03, ppm: 2600, draw: x => { x.fillStyle = PAPER; band(x, -.6, .6, u => -.124 + .006 * Math.sin(u * 5) + .02 * clamp(Math.abs(u) * 3 - .9), -.18); } }));
  const flares = []; innWins((u, v, w, h, n) => { if (n === 'up') return; const f = S.add(glowDisc(n === 'lamp' ? .03 : .018, '#ffcf8a')); f.position.set(u + w / 2, v + h / 2, -.108); f.userData.n = n; flares.push(f); });
  const doorFlare = S.add(glowDisc(.035, '#ffc888')); doorFlare.position.set(IX + DOOR + .0065, GY + .01, -.108);
  const snows = SNOWS(S, U, [-.117, -.08, -.03]);
  tint(ben, '#a8b4da'); tint(cloud, '#5a6898', .45); tint(hills, '#5a6896'); tint(far, '#8a96c2'); tint(rail, '#2a3258'); tint(train, '#1a2040'); tint(near, '#9ca8d0'); tint(inn, '#b4bedc'); tint(roofs, '#e0e6f6'); innGlow2.material.color.setScalar(.6);
  tint(cart, '#141a30'); plaids.material.color.setScalar(.45); tint(bank, '#b0bade'); tint(heather, '#4a3a62'); tint(front, '#0c1024');
  const V = {
    dusk: [[-.01, .02, .52, -.01, .0, -.1], [-.0, .016, .46, .0, -.004, -.1]],
    inn: [[-.05, -.03, .3, -.05, -.038, -.1], [-.055, -.032, .26, -.055, -.04, -.1]],
    cart: [[-.2, -.055, .28, -.2, -.065, -.1], [-.16, -.057, .26, -.16, -.066, -.1]],
    yard: [[-.07, -.05, .27, -.07, -.058, -.1], [-.07, -.052, .24, -.07, -.06, -.1]],
    rail: [[-.24, -.02, .3, -.24, -.03, -.125], [-.2, -.022, .27, -.2, -.031, -.125]],
    night: [[0, .012, .5, 0, -.006, -.1], [0, .012, .5, 0, -.006, -.1]],
    thumb: [[.0, .028, .42, .0, .03, -.1], [.0, .028, .42, .0, .03, -.1]],
  };
  const showCart = view === 'cart' || view === 'yard' || view === 'thumb'; cart.visible = plaids.visible = showCart; lantern.visible = showCart;
  train.visible = puff.visible = view === 'rail' || view === 'thumb';
  return {
    S,
    update(t) {
      const k = loop ? 0 : seg(t, E.T0 - 2.4, E.T0 + E.dur), w = seg(t, E.T0, E.T0 + E.dur), lit = (E.lamp ?? 1) * flick(t, loop), kit = (E.kit ?? .6) * flick(t + 3, loop);
      glowMat(inn).value = lit; glowMat(innGlow2).value = kit * .5 + (E.door ? .9 : 0);
      flares.forEach(f => f.userData.set(f.userData.n === 'lamp' ? .2 * lit : .07 * kit)); doorFlare.userData.set(E.door ? .25 : 0);
      U.uLight.value.set(IX + .055, GY + .015, -.1); U.uLit.value = .55 + .2 * dusk;
      const r = E.roadTo != null ? lerp(E.road ?? 1, E.roadTo, ss(seg(w, .1, .9))) : (E.road ?? 0); mixTint(road, '#5a6490', '#9ca8d0', 1 - r); road.visible = r > .01;
      cloud.position.x = loop ? .01 * per(t, 1) : .015 * Math.sin(t * .01);
      smoke.forEach((m, i) => { const p = (t / 12 + i / 2) % 1; m.position.set((i ? IX + IW - .014 : IX + .014) + .006 * p, GY + IH + IR + .03 + .036 * p, -.1095); tint(m, '#7a86b4', Math.sin(Math.PI * p) * .45); });
      if (showCart) { const cx = view === 'cart' ? lerp(-.3, -.15, w) : view === 'thumb' ? -.17 : -.105, bob = view === 'cart' ? .0006 * Math.abs(Math.sin(t * 3.1)) : 0; cart.position.set(cx, GY - .004 + .032 + bob, -.104); plaids.position.set(cx, GY - .004 + .032 + bob, -.1035);
        lantern.position.set(cx - .026, GY - .004 + .032 + .024 + bob, -.103); glowMat(cart).value = flick(t + 7); lantern.userData.set(.3 * flick(t + 7)); }
      if (view === 'rail' || view === 'thumb') { const xh = view === 'thumb' ? .19 : lerp(-.12, -.36, w); train.position.x = xh; puff.position.set(xh + .025 + .004 * ((t / 3) % 1), -.022 + .004 * ((t / 3) % 1), -.1284); tint(puff, '#8a94c0', .5 * Math.sin(Math.PI * ((t / 3) % 1))); glowMat(train).value = 1; }
      snows.forEach(s => s.set(t, E.snow ?? .7));
      this._f = cam(V, view, k, t, S, loop); this._e = .82 + .26 * dusk;
    },
    post() { return { focus: this._f, aper: 5, maxCoc: 3, bloom: { strength: .32, radius: .55, threshold: 1.1 } }; },
    grade() { return { expo: this._e, vig: .5, sat: .95, contrast: .1, lift: [0, .004, .02], gain: [1, 1, 1.03] }; },
  };
}

// ——— the lamp window: thick white wall, the deep sill, small panes with the snow beyond; the old brass lamp; Elspeth trimming it ———
function lampShape(x, g) {
  const c = x || g; if (x) { x.fillStyle = PAPER; x.beginPath(); x.ellipse(0, .002, .012, .0025, 0, 0, TAU); x.fill(); x.fillRect(-.0025, .002, .005, .014);
    x.beginPath(); x.ellipse(0, .02, .009, .0065, 0, 0, TAU); x.fill(); x.fillRect(-.005, .025, .01, .003); }   // foot, stem, oil font, burner
  if (x) { x.save(); x.fillStyle = '#d8d0c0'; x.globalAlpha = .55; x.beginPath(); x.moveTo(-.0035, .028); x.quadraticCurveTo(-.008, .034, -.004, .042); x.lineTo(-.003, .056); x.lineTo(.003, .056); x.lineTo(.004, .042); x.quadraticCurveTo(.008, .034, .0035, .028); x.closePath(); x.fill(); x.restore(); }   // the glass chimney
  if (g) { g.fillStyle = '#fff'; g.beginPath(); g.ellipse(0, .034, .0022, .0045, 0, 0, TAU); g.fill(); g.globalAlpha = .35; g.beginPath(); g.ellipse(0, .036, .006, .01, 0, 0, TAU); g.fill(); g.globalAlpha = 1; }
  if (x) { x.save(); x.fillStyle = '#e8c88a'; x.beginPath(); x.ellipse(0, .034, .0022, .0045, 0, 0, TAU); x.fill(); x.restore(); }
}
export function lampwin(E) {
  const S = stage({ light: [0, -.01, -.1], lightR: .16, lightCol: '#ffc078', key: .4, keyCol: '#c8d0ec', amb: .14, ambCol: '#3a3a5a', floor: .22, keyPos: [-.05, .3, .3], keyTarget: [0, -.03, -.09], keyAngle: 1.1 });
  const { U } = S;
  S.add(skyPanel({ w: .24, h: .2, x: 0, y: .02, z: -.126, stops: [[0, '#0c1434'], [.7, '#1e2a58'], [1, '#2c3a6a']], stars: 0 }));
  const outMoor = S.add(sheet({ U, w: .24, h: .12, x: 0, y: -.02, z: -.1245, trans: .2, shadow: false, ppm: 4000, draw: x => { x.fillStyle = PAPER; band(x, -.12, .12, u => -.012 + .003 * Math.sin(u * 30), -.06); } }));
  const ws = [winSnow(S, U, 0, .02, .24, 51)];
  const frame = S.add(sheet({ U, w: .12, h: .12, x: 0, y: .012, z: -.12, trans: .05, ppm: 7000, draw: x => { x.strokeStyle = PAPER; x.lineWidth = .004; x.strokeRect(-.036, -.048, .072, .096); x.lineWidth = .0022; x.beginPath();
    for (const u of [-.012, .012]) { x.moveTo(u, -.048); x.lineTo(u, .048); } for (const v of [-.016, .016]) { x.moveTo(-.036, v); x.lineTo(.036, v); } x.stroke(); } }));   // six small panes
  const reveal = S.add(sheet({ U, w: .2, h: .16, x: 0, y: .012, z: -.118, trans: .15, ppm: 5000, draw: x => { x.fillStyle = PAPER; x.beginPath(); x.moveTo(-.06, -.07); x.lineTo(-.038, -.05); x.lineTo(-.038, .05); x.lineTo(-.06, .07); x.closePath(); x.fill();
    x.beginPath(); x.moveTo(.06, -.07); x.lineTo(.038, -.05); x.lineTo(.038, .05); x.lineTo(.06, .07); x.closePath(); x.fill(); x.beginPath(); x.moveTo(-.06, .07); x.lineTo(-.038, .05); x.lineTo(.038, .05); x.lineTo(.06, .07); x.closePath(); x.fill(); } }));   // the splayed sides of the deep window
  const wall = S.add(sheet({ U, w: 1.0, h: .4, z: -.115, trans: .2, ppm: 3000, draw: x => { x.fillStyle = PAPER; x.fillRect(-.5, -.2, 1, .4); cut(x, () => { x.fillRect(-.06, -.058, .12, .14); }); } }));
  const sill = S.add(sheet({ U, w: .2, h: .03, x: 0, y: -.062, z: -.11, trans: .1, ppm: 6000, draw: x => { x.fillStyle = PAPER; x.beginPath(); x.moveTo(-.075, .008); x.lineTo(.075, .008); x.lineTo(.068, -.004); x.lineTo(-.068, -.004); x.closePath(); x.fill(); x.fillRect(-.075, -.012, .15, .008); } }));
  const outSill = S.add(sheet({ U, w: .1, h: .02, x: 0, y: -.046, z: -.1235, trans: .2, shadow: false, ppm: 8000, draw: x => { x.fillStyle = PAPER; x.beginPath(); x.moveTo(-.04, -.004); x.quadraticCurveTo(-.02, .006, 0, .003); x.quadraticCurveTo(.02, .007, .04, -.004); x.closePath(); x.fill(); } }));   // snow piling up on the outside ledge
  const lamp = S.add(sheet({ U, w: .04, h: .07, x: .006, y: -.054 + .03, z: -.105, ay: -.03, trans: .3, glow: 3.0, glowCol: '#ffc070', ppm: 14000, glowRes: 1, shadow: false, draw: x => { x.translate(0, -.03); lampShape(x, null); }, glowDraw: g => { g.fillStyle = '#000'; g.fillRect(-.02, -.035, .04, .07); g.translate(0, -.03); lampShape(null, g); } }));
  lamp.position.set(.006, -.054, -.105);
  const flare = S.add(glowDisc(.1, '#ffc888')); flare.position.set(.006, -.02, -.104);
  const pool = S.add(glowDisc(.05, '#ffb870')); pool.position.set(.006, -.054, -.106);
  const her = S.add(sheet({ U, w: .1, h: .2, x: -.04, y: -.11, z: -.095, trans: .02, ppm: 8000, draw: x => folk(x, 0, -.05, .14, { who: 'els', arm: 'trim', flip: true }) }));
  const front = S.add(sheet({ U, w: 1.0, h: .4, z: -.03, trans: .03, ppm: 2500, draw: x => { x.fillStyle = PAPER; band(x, -.5, .5, () => -.17, -.2); x.fillRect(-.5, -.2, .1, .4); } }));
  tint(outMoor, '#a8b4da'); tint(frame, '#e8e2d4'); tint(reveal, '#c8c0b0'); tint(wall, '#a49a8a'); tint(sill, '#d8d0c0'); tint(outSill, '#dce2f4'); tint(lamp, '#8a6a3a'); tint(her, '#100a08'); tint(front, '#08060a');
  her.visible = !!E.her;
  const V = { lamp: [[.0, -.025, .2, .0, -.03, -.11], [.0, -.027, .16, .0, -.032, -.11]], wide: [[-.02, -.01, .34, -.02, -.02, -.11], [-.01, -.012, .3, -.01, -.022, -.11]] };
  return {
    S,
    update(t) {
      const k = seg(t, E.T0 - 2.4, E.T0 + E.dur);
      const on = (E.lightAt != null ? ss(seg(t, E.T0 + E.dur * E.lightAt, E.T0 + E.dur * E.lightAt + 4)) : 1) * (E.low ? .8 : 1) * flick(t);
      glowMat(lamp).value = on; flare.userData.set(.32 * on); pool.userData.set(.2 * on);
      U.uLight.value.set(.006, -.02, -.1); U.uLit.value = .3 + .55 * on;
      ws.forEach(s => s.set(t, 1)); outSill.scale.y = 1 + .5 * seg(t, E.T0, E.T0 + 600);
      this._f = cam(V, E.view, k, t, S, false); this._e = .55 + .45 * on;
    },
    post() { return { focus: this._f, aper: 5, maxCoc: 3, bloom: { strength: .36, radius: .6, threshold: 1.05 } }; },
    grade() { return { expo: this._e, vig: .6, sat: .95, contrast: .1, lift: [.004, .003, .006], gain: [1.02, 1, .95] }; },
  };
}

// ——— the kitchen: the peat fire on its hearth, the swee with the kettle (or the pot, or the girdle), the coats on the pulley rack, two box beds either side of the chimney,
// the settle, the stool, Elspeth's chair; a small deep window with the snow ———
// E.who: 'sup' (supper: Hugh + boy on the settle, Catriona on the stool, Elspeth pouring), 'sleepy' (the boy asleep on Hugh), 'talk' (Hugh's pipe, Catriona, Elspeth knitting, Rob by the door),
//        'alone' (Elspeth standing), 'chair' (Elspeth in her chair), 'empty'
// E.hang: 'kettle' | 'pot' | 'girdle'; E.coats: 0 | 'wet' | 'dry'; E.bedL: 0 | 'open' | 'boy' (curtain half, head on the pillow); E.bedR: 0 | 'shut'; E.smoor: 0..1 (fire banked under ash); E.fire level
export function kitchen(E) {
  const loop = !!E.loop;
  const S = stage({ light: [0, -.1, -.1], lightR: .2, lightCol: '#ff9a50', key: .38, keyCol: '#ffd8b0', amb: .12, ambCol: '#5a3a2a', floor: .22, keyPos: [-.05, .3, .3], keyTarget: [0, -.03, -.09], keyAngle: 1.1 });
  const { U } = S;
  const WX = -.215, FY = -.128;
  S.add(skyPanel({ w: .08, h: .1, x: WX, y: .02, z: -.125, stops: [[0, '#0c1434'], [1, '#22305e']], stars: 0 }));
  const ws = [winSnow(S, U, WX, .02, .08, 61)];
  const wall = S.add(sheet({ U, w: 1.0, h: .4, z: -.118, trans: .2, ppm: 3000, draw: x => { x.fillStyle = PAPER; x.fillRect(-.5, -.2, 1, .4); cut(x, () => { x.fillRect(WX - .02, -.0, .04, .05); }); } }));
  const soot = S.add(sheet({ U, w: .1, h: .1, x: 0, y: -.1, z: -.1172, trans: .05, shadow: false, ppm: 4000, draw: x => { x.fillStyle = PAPER; x.fillRect(-.05, -.05, .1, .1); } }));
  const breast = S.add(sheet({ U, w: .14, h: .4, x: 0, z: -.116, trans: .15, ppm: 4000, draw: x => { x.fillStyle = PAPER; x.fillRect(-.055, -.2, .11, .4); x.fillRect(-.065, -.062, .13, .007);   // chimney breast, the mantel shelf
    cut(x, () => { x.fillRect(-.038, -.136, .076, .07); x.lineWidth = .0005; const R = mulberry(2); for (let y = -.055; y < .2; y += .012) for (let u = -.055 + R() * .01; u < .055; u += .016 + R() * .008) { x.beginPath(); x.moveTo(u, y); x.lineTo(u + .012, y); x.stroke(); } }); } }));   // the hearth opening, stone courses
  const pans = S.add(sheet({ U, w: .14, h: .1, x: 0, y: -.03, z: -.1155, trans: .08, ppm: 8000, draw: x => { x.fillStyle = '#b8703a'; for (const [u, r] of [[-.046, .006], [-.032, .0045], [.034, .005]]) { x.beginPath(); x.arc(u, .0, r, 0, TAU); x.fill(); x.fillRect(u - .0006, r, .0012, .008); }
    x.fillStyle = '#d8d0c0'; for (const u of [-.02, -.008, .006, .018]) { x.beginPath(); x.ellipse(u, -.025, .004, .006, 0, 0, TAU); x.fill(); } } }));   // copper pans on the breast, plates on the mantel shelf
  const peat = S.add(sheet({ U, w: .08, h: .04, x: 0, y: FY + .012, z: -.1158, trans: .1, glow: 3.2, glowCol: '#ff7a34', ppm: 12000, glowRes: 1, shadow: false,
    draw: x => { x.fillStyle = PAPER; const R = mulberry(5); for (let r = 0; r < 3; r++) for (let i = 0; i < 5 - r; i++) { x.save(); x.translate(-.022 + i * .011 + r * .0055, -.008 + r * .0065); x.rotate((R() - .5) * .3); x.fillRect(-.005, -.003, .01, .006); x.restore(); } },
    glowDraw: g => { g.fillStyle = '#000'; g.fillRect(-.04, -.02, .08, .04); g.filter = 'blur(10px)'; g.fillStyle = '#fff'; const R = mulberry(5); for (let r = 0; r < 3; r++) for (let i = 0; i < 5 - r; i++) { g.save(); g.translate(-.022 + i * .011 + r * .0055, -.008 + r * .0065); g.rotate((R() - .5) * .3); g.globalAlpha = .25 + .45 * R() * (1 - r * .25); g.fillRect(-.0052, -.0032, .0104, .0064); g.restore(); } g.filter = 'none'; } }));
  const ash = S.add(sheet({ U, w: .08, h: .04, x: 0, y: FY + .012, z: -.1157, trans: .2, shadow: false, ppm: 10000, draw: x => { x.fillStyle = PAPER; x.beginPath(); x.moveTo(-.03, -.012); x.quadraticCurveTo(-.02, .012, 0, .014); x.quadraticCurveTo(.02, .012, .03, -.012); x.closePath(); x.fill(); } }));
  const fireFlare = S.add(glowDisc(.12, '#ff8a40')); fireFlare.position.set(0, FY + .015, -.112);
  const swee = S.add(sheet({ U, w: .1, h: .12, x: 0, y: -.08, z: -.1145, trans: .05, ppm: 9000, draw: x => { x.fillStyle = PAPER; x.fillRect(.031, -.056, .0035, .1); x.fillRect(-.012, .028, .046, .003); x.fillRect(-.002, .011, .0012, .018); x.fillRect(.012, .015, .001, .014); } }));   // post, arm, two chains
  const hang = E.hang || 'kettle';
  const pot = S.add(sheet({ U, w: .06, h: .06, x: 0, y: -.08, z: -.1143, trans: .05, ppm: 10000, draw: x => { x.fillStyle = PAPER; x.strokeStyle = PAPER;
    if (hang === 'girdle') { x.lineWidth = .001; x.beginPath(); x.moveTo(-.0015, .011); x.lineTo(-.016, -.01); x.moveTo(-.0015, .011); x.lineTo(.013, -.01); x.stroke(); x.fillRect(-.02, -.012, .037, .0022); x.fillStyle = '#c8a878'; for (let k = 0; k < 4; k++) { x.beginPath(); x.moveTo(-.018 + k * .009, -.0098); x.lineTo(-.011 + k * .009, -.0098); x.lineTo(-.014 + k * .009, -.0075); x.closePath(); x.fill(); } }
    else if (hang === 'pot') { x.beginPath(); x.ellipse(-.0015, -.006, .014, .011, 0, 0, Math.PI, true); x.lineTo(.0125, .003); x.lineTo(-.0155, .003); x.fill(); x.fillRect(-.017, .002, .031, .003); x.lineWidth = .001; x.beginPath(); x.arc(-.0015, .004, .013, Math.PI, 0); x.stroke(); }
    else { x.beginPath(); x.ellipse(-.0015, -.006, .009, .008, 0, Math.PI, 0, true); x.lineTo(.0075, -.008); x.lineTo(-.0105, -.008); x.fill(); x.fillRect(-.012, -.009, .021, .002); x.beginPath(); x.moveTo(-.009, -.004); x.lineTo(-.018, .002); x.lineTo(-.017, .004); x.lineTo(-.008, -.001); x.fill();
      x.lineWidth = .001; x.beginPath(); x.arc(-.0015, -.002, .006, Math.PI * 1.1, Math.PI * 1.9, true); x.stroke(); x.fillRect(-.002, .003, .001, .008); } } }));
  const cakes = S.add(sheet({ U, w: .04, h: .03, x: -.022, y: FY + .002, z: -.1135, trans: .08, ppm: 12000, draw: x => { x.fillStyle = '#2a2016'; x.fillRect(-.012, -.006, .024, .002); x.fillRect(-.012, -.006, .0012, .012); x.fillRect(.0108, -.006, .0012, .012); x.fillStyle = '#c8a878'; for (let k = 0; k < 4; k++) { x.save(); x.translate(-.008 + k * .0055, -.0035); x.rotate(.15); x.beginPath(); x.moveTo(0, 0); x.lineTo(.005, 0); x.lineTo(0, .009); x.closePath(); x.fill(); x.restore(); } } }));   // oatcakes standing up to crisp
  const steam = [0, 1].map(i => S.add(sheet({ U, w: .012, h: .03, z: -.1135, trans: .9, shadow: false, recv: false, ppm: 12000, finish: { grain: false, rim: 0, under: 0 }, draw: c => { c.strokeStyle = PAPER; c.lineWidth = .0008; c.lineCap = 'round'; c.beginPath(); for (let k = 0; k <= 30; k++) { const yy = -.014 + k * .001, xx = .0025 * Math.sin(yy * 260 + i * 2); k ? c.lineTo(xx, yy) : c.moveTo(xx, yy); } c.stroke(); } })));
  // two box beds in the wall either side of the chimney: inside (dark, pillow, maybe a small head), the panelled front with its opening, the checked curtain on its pivot
  const BL = -.135, BR = .135, BY = -.085, OW = .066, OH = .062;
  const bedIn = S.add(sheet({ U, w: .5, h: .12, x: 0, y: BY, z: -.1168, trans: .1, shadow: false, ppm: 6000, draw: x => { for (const bx of [BL, BR]) { x.fillStyle = '#2a1c12'; x.fillRect(bx - OW / 2, -OH / 2, OW, OH); x.fillStyle = '#b8b0a0'; x.fillRect(bx - OW / 2, -OH / 2, OW, .018); x.fillStyle = '#d8d0c0'; x.beginPath(); x.ellipse(bx - OW / 2 + .012, -OH / 2 + .02, .009, .004, 0, 0, TAU); x.fill(); x.fillStyle = '#5a4a3a';
    for (let j = 0; j < 5; j++) x.fillRect(bx - OW / 2 + .003 + j * .013, OH / 2 - .012, .01, .009); } } }));   // linen, pillow, the newspaper lining showing at the back
  const head = S.add(sheet({ U, w: .03, h: .02, x: BL - OW / 2 + .013, y: BY - OH / 2 + .026, z: -.1166, trans: .05, shadow: false, ppm: 12000, draw: x => { x.fillStyle = PAPER; x.beginPath(); x.ellipse(0, 0, .0052, .0045, 0, 0, TAU); x.fill(); for (let k = 0; k < 4; k++) { x.beginPath(); x.ellipse(-.003 + k * .002, .004, .0012, .002, (k - 1.5) * .4, 0, TAU); x.fill(); } } }));
  const blanket = S.add(sheet({ U, w: .08, h: .03, x: BL + .006, y: BY - OH / 2 + .017, z: -.1165, trans: .1, shadow: false, ppm: 9000, draw: x => { x.save(); x.beginPath(); x.moveTo(-.03, -.006); x.quadraticCurveTo(-.02, .009, 0, .008); x.quadraticCurveTo(.02, .008, .03, -.006); x.closePath(); x.clip(); check(x, -.03, -.01, .06, .02, .003, ['#5a4a3a', '#7a6a50', '#4a3a2a']); x.restore(); } }));
  const beds = S.add(sheet({ U, w: .6, h: .16, x: 0, y: BY, z: -.1145, trans: .08, ppm: 5000, draw: x => { x.fillStyle = PAPER; for (const bx of [BL, BR]) { x.fillRect(bx - .05, -.052, .1, .108); x.fillRect(bx - .054, .052, .108, .005); }
    cut(x, () => { for (const bx of [BL, BR]) x.fillRect(bx - OW / 2, -OH / 2, OW, OH); x.lineWidth = .0005; for (const bx of [BL, BR]) for (const u of [-.044, .044]) { x.strokeRect(bx + u - .004, -.045, .008, .09); } }); } }));
  const curt = [BL, BR].map((bx, i) => S.add(sheet({ U, w: OW, h: OH + .004, x: bx, y: BY + .002, ax: i ? -OW / 2 : OW / 2, z: -.1142, trans: .25, ppm: 8000, draw: x => { check(x, -OW / 2, -OH / 2 - .002, OW, OH + .004, .0045, ['#8a2e28', '#2a4a34', '#8a2e28', '#1e2c44', '#d0c090']); x.fillStyle = '#2a1a10'; x.fillRect(-OW / 2, OH / 2 - .0005, OW, .0025); } })));
  const rack = S.add(sheet({ U, w: .36, h: .1, x: 0, y: .1, z: -.108, trans: .05, shadow: false, ppm: 6000, draw: x => { x.fillStyle = PAPER; x.fillRect(-.14, -.014, .28, .0025); x.fillRect(-.14, -.004, .28, .0025); for (const u of [-.12, .12]) x.fillRect(u, -.004, .0008, .06); } }));
  const coats = S.add(sheet({ U, w: .3, h: .1, x: 0, y: .066, z: -.1075, trans: .2, ppm: 7000, draw: x => {
    const hangOne = (u, w, h, f) => { x.save(); x.beginPath(); x.moveTo(u - w / 2, .033); x.lineTo(u + w / 2, .033); x.lineTo(u + w / 2 + .003, .033 - h); x.lineTo(u - w / 2 - .003, .033 - h); x.closePath(); x.clip(); f(u - w / 2 - .004, .033 - h, w + .008, h); x.restore(); };
    hangOne(-.1, .034, .07, (a, b, w, h) => { x.fillStyle = '#2e2a32'; x.fillRect(a, b, w, h); });                           // Hugh's long coat
    hangOne(-.058, .036, .04, (a, b, w, h) => check(x, a, b, w, h, .0035));                                                    // a plaid
    hangOne(-.018, .026, .032, (a, b, w, h) => { x.fillStyle = '#4a3a2a'; x.fillRect(a, b, w, h); });                           // the boy's jacket
    hangOne(.024, .032, .058, (a, b, w, h) => { x.fillStyle = '#26283a'; x.fillRect(a, b, w, h); });                            // Miss Grant's travelling coat
    hangOne(.062, .036, .036, (a, b, w, h) => check(x, a, b, w, h, .0032, ['#2a4a34', '#1e2c44', '#2a4a34', '#8a2e28']));        // two more plaids
    hangOne(.1, .034, .04, (a, b, w, h) => check(x, a, b, w, h, .004, ['#5a4a6a', '#3a3050', '#c8b890'])); } }));
  const wisps = [0, 1, 2, 3].map(i => S.add(sheet({ U, w: .012, h: .03, z: -.107, trans: .9, shadow: false, recv: false, ppm: 12000, finish: { grain: false, rim: 0, under: 0 }, draw: c => { c.strokeStyle = PAPER; c.lineWidth = .0007; c.lineCap = 'round'; c.beginPath(); for (let k = 0; k <= 30; k++) { const yy = -.014 + k * .001, xx = .002 * Math.sin(yy * 240 + i * 2); k ? c.lineTo(xx, yy) : c.moveTo(xx, yy); } c.stroke(); } })));
  const rafters = S.add(sheet({ U, w: 1.0, h: .4, z: -.106, trans: .05, ppm: 3000, draw: x => { x.fillStyle = PAPER; x.fillRect(-.5, .105, 1, .012); x.fillRect(-.5, .13, 1, .07); for (let u = -.45; u < .5; u += .09) x.fillRect(u, .105, .008, .095); } }));
  const clock = S.add(sheet({ U, w: .04, h: .06, x: .215, y: .015, z: -.1165, trans: .05, ppm: 9000, draw: x => { x.fillStyle = PAPER; x.beginPath(); x.arc(0, .01, .011, 0, TAU); x.fill(); x.fillRect(-.006, -.025, .012, .03); x.save(); x.fillStyle = '#d8d0c0'; x.beginPath(); x.arc(0, .01, .008, 0, TAU); x.fill(); x.strokeStyle = '#000'; x.lineWidth = .0008; x.beginPath(); x.moveTo(0, .01); x.lineTo(0, .016); x.moveTo(0, .01); x.lineTo(.004, .008); x.stroke(); x.restore(); } }));
  const pend = S.add(sheet({ U, w: .01, h: .03, x: .215, y: -.004, ay: .01, z: -.1162, trans: .05, shadow: false, ppm: 12000, draw: x => { x.fillStyle = PAPER; x.fillRect(-.0004, -.004, .0008, .014); x.beginPath(); x.arc(0, -.005, .002, 0, TAU); x.fill(); } }));
  const wframe = S.add(sheet({ U, w: .06, h: .07, x: WX, y: .025, z: -.117, trans: .05, ppm: 8000, draw: x => { x.strokeStyle = PAPER; x.lineWidth = .003; x.strokeRect(-.02, -.025, .04, .05); x.lineWidth = .0015; x.beginPath(); x.moveTo(0, -.025); x.lineTo(0, .025); x.moveTo(-.02, 0); x.lineTo(.02, 0); x.stroke(); x.fillStyle = PAPER; x.fillRect(-.026, -.03, .052, .005); } }));
  // furniture and people
  const settle = S.add(sheet({ U, w: .12, h: .12, x: .1, y: -.1, z: -.094, trans: .08, ppm: 7000, draw: x => { x.fillStyle = PAPER; x.fillRect(.03, -.04, .008, .1); x.fillRect(-.05, -.012, .088, .006); x.fillRect(-.05, -.04, .005, .03); x.fillRect(.0, -.04, .005, .03); x.fillRect(-.052, -.012, .005, .03); } }));
  const who0 = E.who || 'empty', who = who0 === 'thumb' ? 'sup' : who0;
  const hugh = S.add(sheet({ U, w: .1, h: .14, x: .1, y: -.1, z: -.0925, trans: .02, ppm: 8000, draw: x => folk(x, .0, -.036, .105, { who: 'hugh', pose: 'sit', arm: who === 'talk' ? 'pipe' : who === 'sup' ? 'cup' : 0 }) }));
  const boy = S.add(sheet({ U, w: .1, h: .14, x: .128, y: -.1, z: -.0928, trans: .02, ppm: 8000, draw: x => folk(x, .0, -.0255, .075, { who: 'boy', pose: 'sit', tilt: who === 'sleepy' ? -.5 : 0 }) }));
  const stool = S.add(sheet({ U, w: .05, h: .04, x: -.065, y: -.13, z: -.09, trans: .08, ppm: 9000, draw: x => { x.fillStyle = PAPER; x.fillRect(-.012, .002, .024, .004); x.fillRect(-.01, -.012, .003, .014); x.fillRect(.007, -.012, .003, .014); } }));
  const cat = S.add(sheet({ U, w: .1, h: .14, x: -.066, y: -.1, z: -.0895, trans: .02, ppm: 8000, draw: x => folk(x, .0, -.047, .088, { who: 'cat', pose: 'sit', flip: true, arm: 'cup' }) }));
  const chair = S.add(sheet({ U, w: .08, h: .1, x: -.13, y: -.1, z: -.088, trans: .08, ppm: 8000, draw: x => { x.fillStyle = PAPER; x.fillRect(-.024, -.012, .046, .005); x.fillRect(-.024, -.012, .005, .07); for (let k = 0; k < 4; k++) x.fillRect(-.026, .01 + k * .012, .01, .002); x.fillRect(-.022, -.04, .004, .03); x.fillRect(.016, -.04, .004, .03); } }));
  const sitting = who === 'talk' || who === 'chair';
  const els = S.add(sheet({ U, w: .1, h: .15, x: sitting ? -.126 : -.105, y: -.1, z: -.087, trans: .02, ppm: 8000, draw: x => sitting ? folk(x, .0, -.03, .088, { who: 'els', pose: 'sit', flip: true, arm: who === 'talk' ? 'knit' : 0 }) : folk(x, 0, -.04, .108, { who: 'els', flip: true, arm: who === 'sup' ? 'pour' : 0 }) }));
  const rob = S.add(sheet({ U, w: .1, h: .14, x: .205, y: -.1, z: -.091, trans: .02, ppm: 8000, draw: x => folk(x, .0, -.036, .11, { who: 'rob', pose: 'sit' }) }));
  const bench = S.add(sheet({ U, w: .08, h: .06, x: .205, y: -.12, z: -.0915, trans: .08, ppm: 8000, draw: x => { x.fillStyle = PAPER; x.fillRect(-.03, .008, .06, .005); x.fillRect(-.026, -.018, .004, .026); x.fillRect(.022, -.018, .004, .026); } }));
  const floor = S.add(sheet({ U, w: 1.0, h: .4, z: -.065, trans: .2, ppm: 3000, draw: x => { x.fillStyle = PAPER; band(x, -.5, .5, () => -.138, -.2); cut(x, () => { x.lineWidth = .0005; const R = mulberry(3); for (let i = 0; i < 4; i++) { const yy = -.143 - i * .012; x.beginPath(); x.moveTo(-.5, yy); x.lineTo(.5, yy); x.stroke(); for (let u = -.5 + R() * .03; u < .5; u += .03 + R() * .02) { x.beginPath(); x.moveTo(u, yy); x.lineTo(u, yy - .012); x.stroke(); } } }); } }));   // flagstones
  const front = S.add(sheet({ U, w: 1.0, h: .4, z: -.025, trans: .03, ppm: 2500, draw: x => { x.fillStyle = PAPER; band(x, -.5, .5, u => -.182 + .002 * Math.sin(u * 7), -.2); } }));
  tint(wall, '#8a7058'); tint(soot, '#120a06'); tint(breast, '#6a5440'); pans.material.color.setScalar(.7); tint(peat, '#3a2216'); tint(ash, '#5a5048'); tint(swee, '#2e2a2a'); tint(pot, '#5a5052');
  cakes.material.color.setScalar(.8); bedIn.material.color.setScalar(.6); tint(head, '#1a120c'); blanket.material.color.setScalar(.75); tint(beds, '#4a3220'); curt.forEach(c => c.material.color.setScalar(.72)); tint(rack, '#2a1c12'); coats.material.color.setScalar(.72);
  tint(rafters, '#1a120a'); tint(clock, '#3a2416'); clock.material.color.setScalar(.7); tint(pend, '#8a6a3a'); tint(wframe, '#d8d0c0'); tint(settle, '#3a2416'); tint(bench, '#3a2416'); tint(stool, '#3a2416'); tint(chair, '#3a2416');
  [hugh, boy, cat, els, rob].forEach(m => tint(m, '#120a08')); tint(floor, '#5a4434'); tint(front, '#0a0604');
  hugh.visible = ['sup', 'sleepy', 'talk'].includes(who); boy.visible = (who === 'sup' && who0 !== 'thumb') || who === 'sleepy'; cat.visible = who === 'sup' || who === 'talk' || who === 'sleepy'; stool.visible = true;
  els.visible = who !== 'empty' && who !== 'sleepy' && E.view !== 'bed'; rob.visible = bench.visible = who === 'talk'; chair.visible = true;
  coats.visible = !!E.coats; head.visible = E.bedL === 'boy'; blanket.visible = E.bedL === 'boy';
  const cL = E.bedL === 'boy' ? .5 : E.bedL === 'open' ? 0 : .5, cR = E.bedR === 'shut' ? 1 : .15;
  curt[0].scale.x = Math.max(.04, cL); curt[1].scale.x = Math.max(.04, cR);
  const V = {
    wide: [[0, -.012, .5, 0, -.036, -.1], [.008, -.016, .44, .008, -.039, -.1]],
    hearth: [[0, -.083, .2, 0, -.097, -.116], [0, -.086, .16, 0, -.099, -.116]],
    coats: [[0, .055, .3, 0, .075, -.108], [.012, .05, .26, .012, .072, -.108]],
    settle: [[.105, -.076, .28, .105, -.086, -.093], [.11, -.079, .24, .11, -.087, -.093]],
    bed: [[BL, -.078, .23, BL, -.087, -.116], [BL, -.08, .19, BL, -.089, -.116]],
    chair: [[-.085, -.074, .3, -.075, -.086, -.1], [-.09, -.077, .26, -.08, -.088, -.1]],
    thumb: [[0, -.03, .42, 0, -.046, -.1], [0, -.03, .42, 0, -.046, -.1]],
  };
  return {
    S,
    update(t) {
      const k = loop ? 0 : seg(t, E.T0 - 2.4, E.T0 + E.dur), w = seg(t, E.T0, E.T0 + E.dur);
      const sm = E.smoorTo != null ? lerp(E.smoor ?? 0, E.smoorTo, ss(seg(w, .2, .7))) : (E.smoor ?? 0);
      const fire = (E.fire ?? 1) * (1 - .7 * sm) * peatK(t, loop);
      glowMat(peat).value = fire; fireFlare.userData.set(.55 * fire); ash.visible = sm > .02; ash.scale.y = .3 + .7 * sm; tint(ash, '#4a4038', sm);
      U.uLight.value.set(0, FY + .02, -.11); U.uLit.value = .4 + .5 * fire;
      const st = hang === 'girdle' ? 0 : (E.quiet ? .3 : .7);
      steam.forEach((m, i) => { const p = ((t / 8 + i / 2) % 1); m.position.set(-.018 + .002 * Math.sin(t * .4 + i) - .006 * p, -.074 + .012 * p, -.1135); const a = Math.sin(p * Math.PI) * st; m.visible = a > .02; tint(m, '#d8cfc0', a); });
      wisps.forEach((m, i) => { const p = ((t / 10 + i / 4) % 1); m.position.set(-.1 + i * .062 + .002 * Math.sin(t * .3 + i), .045 + .02 * p, -.107); const a = E.coats === 'wet' ? Math.sin(p * Math.PI) * .45 : 0; m.visible = a > .02; tint(m, '#c8bcb0', a); });
      pend.rotation.z = .12 * Math.sin(TAU * t / 2);
      if (!loop && who === 'talk') els.rotation.z = .004 * Math.sin(t * .8);
      ws.forEach(s => s.set(t, 1));
      this._f = cam(V, E.view, k, t, S, loop); this._e = .62 + .4 * fire;
    },
    post() { return { focus: this._f, aper: 5, maxCoc: 3, bloom: { strength: .36, radius: .6, threshold: 1.05 } }; },
    grade() { return { expo: this._e, vig: .6, sat: .95, contrast: .1, lift: [.006, .002, 0], gain: [1.04, 1, .92] }; },
  };
}

// ——— the little room under the eaves: the slope of the roof, a small window in it with snow, the warm chimney stones, the bed with the patchwork quilt, a candle on the chair ———
export function loft(E) {
  const S = stage({ light: [-.08, -.06, -.1], lightR: .18, lightCol: '#ffc078', key: .4, keyCol: '#c8d0ec', amb: .14, ambCol: '#3a3448', floor: .22, keyPos: [-.05, .3, .3], keyTarget: [0, -.03, -.09], keyAngle: 1.1 });
  const { U } = S;
  const SKX = .14, SKY = .06, SA = .38, SL = u => .16 - .4 * (u + .16);
  S.add(skyPanel({ w: .1, h: .1, x: SKX, y: SKY, z: -.125, stops: [[0, '#0c1434'], [1, '#22305e']], stars: 0 }));
  const ws = [winSnow(S, U, SKX, SKY, .1, 71)];
  const wall = S.add(sheet({ U, w: 1.0, h: .4, z: -.118, trans: .22, ppm: 3000, draw: x => { x.fillStyle = PAPER; x.fillRect(-.5, -.2, 1, .4); cut(x, () => { x.translate(SKX, SKY); x.rotate(-SA); x.fillRect(-.022, -.02, .044, .04); }); } }));
  const stones = S.add(sheet({ U, w: .12, h: .4, x: -.19, z: -.1175, trans: .1, ppm: 4000, draw: x => { x.fillStyle = PAPER; x.fillRect(-.05, -.2, .1, .4); cut(x, () => { x.lineWidth = .0006; const R = mulberry(8); for (let y = -.2; y < .2; y += .014) for (let u = -.05 + R() * .01; u < .05; u += .02 + R() * .01) { x.beginPath(); x.roundRect(u, y, .018, .011, .002); x.stroke(); } }); } }));   // the chimney wall
  const slope = S.add(sheet({ U, w: 1.0, h: .4, z: -.116, trans: .1, ppm: 3000, draw: x => { x.fillStyle = PAPER; x.beginPath(); x.moveTo(-.5, .2); x.lineTo(-.5, .16); x.lineTo(-.16, .16); x.lineTo(.34, -.04); x.lineTo(.5, -.04); x.lineTo(.5, .2); x.closePath(); x.fill();
    cut(x, () => { x.save(); x.translate(SKX, SKY); x.rotate(-SA); x.fillRect(-.022, -.02, .044, .04); x.restore(); x.lineWidth = .0006; for (let k = 1; k < 16; k++) { x.beginPath(); x.moveTo(-.5, SL(-.5) + k * .014); x.lineTo(.5, SL(.5) + k * .014); x.stroke(); } }); } }));   // the underside of the roof, boarded
  const skyFrame = S.add(sheet({ U, w: .08, h: .08, x: SKX, y: SKY, z: -.1155, trans: .05, ppm: 8000, draw: x => { x.rotate(-SA); x.strokeStyle = PAPER; x.lineWidth = .003; x.strokeRect(-.022, -.02, .044, .04); x.lineWidth = .0015; x.beginPath(); x.moveTo(0, -.02); x.lineTo(0, .02); x.stroke(); } }));
  const pegs = S.add(sheet({ U, w: .1, h: .1, x: -.08, y: .02, z: -.114, trans: .06, ppm: 8000, draw: x => { x.fillStyle = PAPER; x.fillRect(-.04, .0, .08, .004); for (const u of [-.03, -.01, .01, .03]) x.fillRect(u, -.004, .002, .004);
    x.beginPath(); x.moveTo(-.014, -.002); x.lineTo(-.006, -.002); x.lineTo(-.002, -.045); x.lineTo(-.018, -.045); x.closePath(); x.fill(); } }));   // her shawl on a peg
  const wash = S.add(sheet({ U, w: .06, h: .08, x: -.11, y: -.1, z: -.105, trans: .06, ppm: 8000, draw: x => { x.fillStyle = PAPER; x.fillRect(-.02, .012, .04, .004); x.fillRect(-.018, -.04, .004, .052); x.fillRect(.014, -.04, .004, .052); x.beginPath(); x.ellipse(0, .018, .012, .004, 0, Math.PI, 0, true); x.fill(); x.fillRect(-.004, .018, .008, .012); x.beginPath(); x.moveTo(.004, .028); x.lineTo(.008, .03); x.lineTo(.004, .026); x.fill(); } }));   // washstand, basin and jug
  const bed = S.add(sheet({ U, w: .2, h: .1, x: .06, y: -.1, z: -.1, trans: .08, ppm: 6000, draw: x => { x.fillStyle = PAPER; x.fillRect(-.08, -.01, .006, .045); x.fillRect(.074, -.01, .006, .032); x.fillRect(-.08, -.01, .16, .012); x.fillRect(-.078, -.04, .005, .03); x.fillRect(.073, -.04, .005, .03); } }));
  const quilt = S.add(sheet({ U, w: .2, h: .06, x: .065, y: -.084, z: -.0985, trans: .3, ppm: 9000, draw: x => { x.save(); x.beginPath(); x.moveTo(-.064, .0); x.quadraticCurveTo(-.06, .014, -.04, .016); x.lineTo(.07, .014); x.lineTo(.074, -.016); x.lineTo(-.066, -.016); x.closePath(); x.clip();
    const C = ['#7a2a26', '#2a4a34', '#b8b0a0', '#2a3050', '#8a6a4a', '#5a4a6a', '#c8b890', '#6a3a30']; let i = 0; for (let yy = -.016; yy < .02; yy += .0075) for (let u = -.066; u < .075; u += .0075) { const c = C[(i++ * 5) % 8]; if ((i % 7) === 3) check(x, u, yy, .0074, .0074, .0012); else { x.fillStyle = c; x.fillRect(u, yy, .0074, .0074); } } x.restore();
    x.fillStyle = '#d8d0c0'; x.beginPath(); x.ellipse(-.058, .016, .012, .005, 0, 0, TAU); x.fill(); } }));   // the patchwork quilt (tartan squares among plain wool), the pillow
  const sleeper = S.add(sheet({ U, w: .03, h: .02, x: .007, y: -.064, z: -.0982, trans: .05, shadow: false, ppm: 12000, draw: x => { x.fillStyle = PAPER; x.beginPath(); x.ellipse(0, 0, .0055, .0045, 0, 0, TAU); x.fill(); x.beginPath(); x.ellipse(-.004, .003, .0035, .0028, 0, 0, TAU); x.fill(); } }));
  const chair = S.add(sheet({ U, w: .06, h: .08, x: -.055, y: -.1, z: -.097, trans: .06, ppm: 8000, draw: x => { x.fillStyle = PAPER; x.fillRect(-.014, .0, .028, .004); x.fillRect(.01, .0, .004, .04); x.fillRect(-.014, -.04, .003, .04); x.fillRect(.011, -.04, .003, .04); x.fillRect(-.006, .004, .005, .002); x.fillRect(-.0045, .006, .002, .008); } }));
  const flame = S.add(sheet({ U, w: .02, h: .02, x: -.058, y: -.083, z: -.0965, trans: .6, glow: 3.0, glowCol: '#ffc070', ppm: 14000, glowRes: 1, shadow: false, draw: x => { x.fillStyle = '#e8c88a'; x.beginPath(); x.ellipse(0, 0, .0012, .0026, 0, 0, TAU); x.fill(); }, glowDraw: g => { g.fillStyle = '#000'; g.fillRect(-.01, -.01, .02, .02); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(0, 0, .0012, .0026, 0, 0, TAU); g.fill(); } }));
  const cflare = S.add(glowDisc(.06, '#ffc888')); cflare.position.set(-.058, -.083, -.096);
  const floor = S.add(sheet({ U, w: 1.0, h: .4, z: -.07, trans: .2, ppm: 3000, draw: x => { x.fillStyle = PAPER; band(x, -.5, .5, () => -.142, -.2); cut(x, () => { x.lineWidth = .0005; for (let i = 0; i < 4; i++) { const yy = -.147 - i * .012; x.beginPath(); x.moveTo(-.5, yy); x.lineTo(.5, yy); x.stroke(); } }); } }));
  const front = S.add(sheet({ U, w: 1.0, h: .4, z: -.025, trans: .03, ppm: 2500, draw: x => { x.fillStyle = PAPER; band(x, -.5, .5, u => -.18 + .002 * Math.sin(u * 7), -.2); } }));
  tint(wall, '#8a7a68'); tint(stones, '#7a6450'); tint(slope, '#3a2a1c'); tint(skyFrame, '#d8d0c0'); tint(pegs, '#2a1c12'); tint(wash, '#3a2a1e'); tint(bed, '#3a2416'); quilt.material.color.setScalar(.75); tint(sleeper, '#1a120c'); tint(chair, '#3a2416'); tint(flame, '#8a6a3a'); tint(floor, '#5a4434'); tint(front, '#0a0604');
  sleeper.visible = !!E.sleep;
  const V = { room: [[.0, -.012, .44, .0, -.03, -.1], [.01, -.016, .38, .01, -.034, -.1]], quilt: [[.04, -.07, .24, .04, -.08, -.1], [.045, -.072, .2, .045, -.082, -.1]], window: [[SKX - .01, .02, .26, SKX, .04, -.12], [SKX - .01, .018, .22, SKX, .04, -.12]] };
  return {
    S,
    update(t) {
      const k = seg(t, E.T0 - 2.4, E.T0 + E.dur), c = (E.candle ?? 1) * (E.out ? 1 - ss(seg(t, E.T0 + E.dur - 16, E.T0 + E.dur - 8)) : 1) * flick(t);
      glowMat(flame).value = c; cflare.userData.set(.4 * c); flame.visible = c > .01;
      U.uLight.value.set(-.058, -.07, -.1); U.uLit.value = .3 + .55 * c;
      ws.forEach(s => s.set(t, 1));
      this._f = cam(V, E.view, k, t, S, false); this._e = .5 + .5 * c + .15 * (1 - c);
    },
    post() { return { focus: this._f, aper: 5, maxCoc: 3, bloom: { strength: .36, radius: .6, threshold: 1.05 } }; },
    grade() { return { expo: this._e, vig: .6, sat: .95, contrast: .1, lift: [.004, .003, .008], gain: [1.02, 1, .96] }; },
  };
}

// ——— the stable: Morag in the end stall in her blanket, the cow lying down, the hens on their beam, a lantern on the post ———
export function stable(E) {
  const S = stage({ light: [.1, .0, -.1], lightR: .2, lightCol: '#ffc27a', key: .7, keyCol: '#ffd0a0', amb: .26, ambCol: '#5a4434', floor: .22, keyPos: [-.05, .3, .3], keyTarget: [0, -.03, -.09], keyAngle: 1.1 });
  const { U } = S;
  const LX = .1, LY = .0;
  S.add(skyPanel({ w: .1, h: .08, x: -.16, y: .04, z: -.125, stops: [[0, '#0c1434'], [1, '#22305e']], stars: 0 }));
  const ws = [winSnow(S, U, -.16, .04, .1, 81)];
  const wall = S.add(sheet({ U, w: 1.0, h: .4, z: -.118, trans: .2, ppm: 3000, draw: x => { x.fillStyle = PAPER; x.fillRect(-.5, -.2, 1, .4); cut(x, () => { x.fillRect(-.18, .025, .04, .03); x.lineWidth = .0006; for (let u = -.5; u < .5; u += .014) { x.beginPath(); x.moveTo(u, -.2); x.lineTo(u, .2); x.stroke(); } }); } }));
  const beam = S.add(sheet({ U, w: 1.0, h: .2, y: .08, z: -.112, trans: .06, ppm: 5000, draw: x => { x.fillStyle = PAPER; x.fillRect(-.5, -.004, 1, .006);
    for (const u of [-.06, -.035, -.012, .014]) { x.beginPath(); x.ellipse(u, .007, .008, .0065, 0, 0, TAU); x.fill(); x.beginPath(); x.ellipse(u - .007, .011, .003, .003, 0, 0, TAU); x.fill(); x.beginPath(); x.moveTo(u + .006, .006); x.lineTo(u + .012, .014); x.lineTo(u + .008, .004); x.fill(); } } }));   // the hens, heads tucked
  const hay = S.add(sheet({ U, w: .2, h: .1, x: -.01, y: -.03, z: -.11, trans: .1, ppm: 6000, draw: x => { x.fillStyle = PAPER; x.fillRect(-.05, -.002, .07, .004); x.lineWidth = .0006; x.strokeStyle = PAPER; const R = mulberry(4); for (let i = 0; i < 80; i++) { const u = -.048 + R() * .066; x.beginPath(); x.moveTo(u, .0); x.lineTo(u + (R() - .5) * .01, .006 + R() * .012); x.stroke(); }
    x.fillRect(-.05, -.03, .004, .03); x.fillRect(.016, -.03, .004, .03); for (let k = 0; k < 6; k++) x.fillRect(-.046 + k * .011, -.028, .0015, .028); } }));   // the hay rack
  const horse = S.add(sheet({ U, w: .18, h: .1, x: .0, y: -.11, z: -.104, trans: .1, ppm: 8000, draw: x => pony(x, .0, -.04, 1.3) }));
  const rug = S.add(sheet({ U, w: .18, h: .1, x: .0, y: -.11, z: -.1035, trans: .3, shadow: false, ppm: 8000, draw: x => { x.save(); x.translate(0, -.04); x.scale(1.3, 1.3); x.beginPath(); x.moveTo(-.016, .046); x.quadraticCurveTo(.0, .05, .026, .044); x.lineTo(.028, .024); x.quadraticCurveTo(.0, .02, -.02, .026); x.closePath(); x.clip(); check(x, -.03, .015, .06, .04, .003); x.restore(); } }));
  const cow = S.add(sheet({ U, w: .14, h: .08, x: -.17, y: -.12, z: -.104, trans: .2, ppm: 7000, draw: x => { x.fillStyle = PAPER; x.beginPath(); x.ellipse(0, .0, .04, .013, 0, Math.PI, 0, true); x.lineTo(.04, -.012); x.lineTo(-.04, -.012); x.fill(); x.beginPath(); x.ellipse(-.044, .004, .009, .007, -.4, 0, TAU); x.fill(); x.beginPath(); x.ellipse(-.044, .012, .004, .0015, .6, 0, TAU); x.fill(); } }));
  const stall = S.add(sheet({ U, w: 1.0, h: .4, z: -.095, trans: .06, ppm: 3600, draw: x => { x.fillStyle = PAPER; for (const u of [-.09, .09]) { x.fillRect(u, -.15, .006, .13); x.beginPath(); x.moveTo(u, -.07); x.lineTo(u + (u < 0 ? -.06 : .06), -.09); x.lineTo(u + (u < 0 ? -.06 : .06), -.095); x.lineTo(u, -.076); x.fill(); } x.fillRect(LX - .002, LY - .1, .004, .2); } }));   // stall boards, the post with the lantern nail
  const lamp = S.add(sheet({ U, w: .02, h: .03, x: LX + .006, y: LY, z: -.093, trans: .3, glow: 3.0, glowCol: '#ffc070', ppm: 12000, glowRes: 1, shadow: false, draw: x => { x.fillStyle = PAPER; x.fillRect(-.004, -.008, .008, .002); x.fillRect(-.004, .006, .008, .002); x.fillRect(-.0005, .008, .001, .004); x.save(); x.fillStyle = '#c8a070'; x.fillRect(-.0035, -.006, .007, .012); x.restore(); }, glowDraw: g => { g.fillStyle = '#000'; g.fillRect(-.01, -.015, .02, .03); g.fillStyle = '#fff'; g.fillRect(-.0035, -.006, .007, .012); } }));
  const flare = S.add(glowDisc(.09, '#ffc88a')); flare.position.set(LX + .006, LY, -.092);
  const straw = S.add(sheet({ U, w: 1.0, h: .4, z: -.07, trans: .1, ppm: 3000, draw: x => { x.fillStyle = PAPER; band(x, -.5, .5, u => -.152 + .002 * Math.sin(u * 40), -.2); } }));
  const front = S.add(sheet({ U, w: 1.0, h: .4, z: -.03, trans: .03, ppm: 2500, draw: x => { x.fillStyle = PAPER; x.fillRect(-.5, -.2, .06, .4); x.fillRect(.44, -.2, .06, .4); band(x, -.5, .5, () => -.18, -.2); } }));
  tint(wall, '#7a5a3c'); tint(beam, '#3a2a1c'); tint(hay, '#6a5030'); tint(horse, '#c8b08a'); rug.material.color.setScalar(.6); tint(cow, '#8a6a4a'); tint(stall, '#2a1a0e'); tint(lamp, '#2a2018'); tint(straw, '#8a6a3a'); tint(front, '#0a0604');
  const V = { pony: [[.0, -.06, .32, .0, -.072, -.1], [.006, -.063, .27, .004, -.074, -.1]], wide: [[-.03, -.03, .44, -.03, -.05, -.1], [-.02, -.034, .4, -.02, -.052, -.1]] };
  return {
    S,
    update(t) {
      const k = seg(t, E.T0 - 2.4, E.T0 + E.dur), on = (E.lantern ?? 1) * flick(t);
      glowMat(lamp).value = on; flare.userData.set(.45 * on);
      U.uLight.value.set(LX, LY, -.09); U.uLit.value = .35 + .5 * on;
      horse.position.y = rug.position.y = -.11 + .0006 * Math.sin(t * .5); horse.rotation.z = rug.rotation.z = .004 * Math.sin(t * .23);
      ws.forEach(s => s.set(t, 1));
      this._f = cam(V, E.view, k, t, S, false); this._e = .65 + .4 * on;
    },
    post() { return { focus: this._f, aper: 5, maxCoc: 3, bloom: { strength: .34, radius: .6, threshold: 1.1 } }; },
    grade() { return { expo: this._e, vig: .58, sat: .92, contrast: .1, lift: [.006, .003, 0], gain: [1.03, 1, .94] }; },
  };
}
