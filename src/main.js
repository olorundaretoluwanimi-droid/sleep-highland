// Highland inn sleep film: the picture runs to just past the voice; then the 60-s glen-at-midnight loop (?loop=1) carries the ambience (looped + darkened in finish.yml).
// Shots are placed from audio/timeline.json (beat start times in the final soundtrack).
import * as THREE from 'three';
import { Pipe } from './post.js';
import { dispose } from './stage.js';
import { ss, clamp } from './lib.js';
import { moor, lampwin, kitchen, loft, stable } from './highland.js';

const Q = new URLSearchParams(location.search), SSAA = +(Q.get('ssaa') || 1), LOOP = Q.has('loop');
const TLJ = await (await fetch('audio/timeline.json')).json();
const b = TLJ.beats, VE = TLJ.voice_end, PIC = VE + 30;
// [beat, [shot id, state] ...]: each beat's time is shared evenly between its shots
const DRY = { coats: 'dry', bedL: 'boy' }, NIGHT = { dusk: 0, kit: .15, lamp: 1, snow: .8 };
const BEATS = [
  [0, ['moor:dusk', { road: 1, lamp: 0, kit: .3 }]],
  [1, ['moor:dusk', { road: 1, roadTo: .35, lamp: 0, kit: .3 }], ['moor:inn', { road: .35, roadTo: 0, lamp: 0, kit: .3, dusk: .9 }], ['lampwin:lamp', { her: 1, lightAt: .35 }], ['lampwin:wide', {}], ['moor:inn', { lamp: 1, kit: .4, dusk: .85 }]],
  [2, ['moor:cart', { dusk: .8 }], ['moor:yard', { dusk: .75, door: 1 }], ['stable:pony', {}], ['moor:inn', { dusk: .7, kit: .8 }]],
  [3, ['kitchen:hearth', { hang: 'kettle' }], ['kitchen:coats', { coats: 'wet', who: 'empty' }], ['kitchen:wide', { who: 'sup', coats: 'wet', hang: 'pot' }], ['kitchen:hearth', { hang: 'girdle' }], ['kitchen:settle', { who: 'sleepy', coats: 'wet' }]],
  [4, ['kitchen:bed', { ...DRY }], ['kitchen:wide', { who: 'alone', ...DRY }], ['loft:room', {}], ['loft:quilt', {}], ['loft:window', {}]],
  [5, ['kitchen:settle', { who: 'talk', ...DRY }], ['moor:rail', { dusk: .45, snow: .6 }], ['kitchen:wide', { who: 'talk', ...DRY }], ['kitchen:hearth', { quiet: 1 }]],
  [6, ['kitchen:wide', { who: 'alone', ...DRY, bedR: 'shut' }], ['kitchen:hearth', { smoor: 0, smoorTo: 1, quiet: 1 }], ['stable:pony', { lantern: 1 }], ['lampwin:lamp', { low: 1 }]],
  [7, ['kitchen:chair', { who: 'chair', ...DRY, bedR: 'shut', smoor: 1, quiet: 1 }], ['moor:night', { ...NIGHT }], ['kitchen:bed', { ...DRY, smoor: 1, quiet: 1 }], ['loft:room', { sleep: 1, candle: .6, out: 1 }], ['kitchen:chair', { who: 'chair', ...DRY, bedR: 'shut', smoor: 1, quiet: 1, fire: .8 }], ['moor:night', { ...NIGHT, loop: 1 }]],
];
const SHOTS = [];
BEATS.forEach(([k, ...shots]) => { const a = b[k] - (k ? 3 : b[0]), e = k < 7 ? b[k + 1] - 3 : VE - 20; shots.forEach(([id, st], i) => SHOTS.push({ id, st, start: a + (e - a) * i / shots.length })); });
SHOTS[SHOTS.length - 1].start = Math.min(SHOTS[SHOTS.length - 1].start, VE - 60);
const TH = { A: ['kitchen:thumb', { who: 'thumb', coats: 'dry', bedL: 'boy', hang: 'kettle' }], B: ['moor:thumb', { dusk: .8, lamp: 1, kit: .6, snow: .6 }] }[Q.get('thumb')];
const plan = TH ? [{ id: TH[0], st: TH[1], start: 0, end: 10 }] : LOOP ? [{ id: 'moor:night', st: { ...NIGHT, loop: 1 }, start: 0, end: 60 }] : SHOTS;
const DUR = TH ? 10 : LOOP ? 60 : PIC;
plan.forEach((s, i) => { s.end = i + 1 < plan.length ? plan[i + 1].start : DUR; });
window.TIMELINE = plan.map(s => [s.id, +s.start.toFixed(1)]);

const FROM = Q.has('from') ? +Q.get('from') : 0, TO = Q.has('to') ? +Q.get('to') : DUR;
window.DUR = +(TO - FROM).toFixed(3);
const BUILD = { moor, lampwin, kitchen, loft, stable };
const DISS = 3;

const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: true });
renderer.setPixelRatio(SSAA); renderer.setSize(1920, 1080, false);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.VSMShadowMap;
renderer.toneMapping = THREE.NoToneMapping; renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
const pipe = new Pipe(renderer, 1920, 1080, SSAA);

const live = new Map();
function get(i) { if (!live.has(i)) { const p = plan[i]; live.set(i, BUILD[p.id.split(':')[0]]({ ...p.st, view: p.id.split(':')[1], T0: p.start, dur: p.end - p.start })); } return live.get(i); }
function gc(keep) { for (const [i, s] of live) if (!keep.includes(i)) { dispose(s.S.scene); live.delete(i); } }
function draw(i, t, target) { const s = get(i); s.update(t); pipe.shot(s.S.scene, s.S.cam, s.post(), target); return s.grade(); }

function R(t) {
  let i = plan.findIndex(p => t >= p.start && t < p.end); if (i < 0) i = plan.length - 1;
  const p = plan[i], tl = t - p.start;
  let g, mixB = 0;
  if (i > 0 && tl < DISS) { draw(i - 1, t, pipe.rtA); g = draw(i, t, pipe.rtB); mixB = ss(tl / DISS); gc([i - 1, i]); }
  else { g = draw(i, t, pipe.rtA); gc([i]); }
  pipe.final({ ...g, mixB, fade: (g.fade ?? 1) * (LOOP ? 1 : ss(clamp(t / 4))) });
}
window.render = t => R(FROM + t);
window.READY = true;
