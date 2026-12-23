import ahh from '../assets/sounds/ahh.mp3';
import boo from '../assets/sounds/boo.mp3';
import celebrate from '../assets/sounds/celebrate.mp3';
import cheer from '../assets/sounds/cheer.mp3';
import crowd from '../assets/sounds/crowd.mp3';
import fulltime from '../assets/sounds/fulltime.mp3';
import ooh from '../assets/sounds/ooh.mp3';
import whistle from '../assets/sounds/whistle.mp3';

const FILES = { ahh, boo, celebrate, cheer, crowd, fulltime, ooh, whistle };
export type Noise = keyof typeof FILES;
const KEY = 'football-league-sound';

let ctx: AudioContext | null = null;
let master: GainNode;
let hum: { source: AudioBufferSourceNode; gain: GainNode } | null = null;
let playing = false; // a match is being watched
const buffers = new Map<Noise, Promise<AudioBuffer>>();

export const soundOn = () => { try { return localStorage.getItem(KEY) !== 'off'; } catch { return true; } };
export function setSound(on: boolean) {
  try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch { /* just this visit, then */ }
  if (ctx) master.gain.setTargetAtTime(on ? 0.9 : 0, ctx.currentTime, 0.05);
}

const load = (name: Noise) => {
  if (!buffers.has(name)) buffers.set(name, fetch(FILES[name]).then((r) => r.arrayBuffer()).then((b) => ctx!.decodeAudioData(b)));
  return buffers.get(name)!;
};
const quiet = () => {}; // the game carries on without a sound that fails to load

/** Call from a tap: browsers only allow sound after one. */
export function startCrowd() {
  if (!ctx) {
    ctx = new AudioContext();
    master = ctx.createGain();
    master.gain.value = soundOn() ? 0.9 : 0;
    master.connect(ctx.destination);
    // Silence when the tablet is locked or the player switches app.
    document.addEventListener('visibilitychange', () => { if (document.hidden) ctx!.suspend().catch(quiet); else if (playing) ctx!.resume().catch(quiet); });
    (Object.keys(FILES) as Noise[]).forEach((n) => load(n).catch(quiet));
  }
  playing = true;
  ctx.resume().catch(quiet);
  load('crowd').then((buffer) => {
    if (!playing || hum) return;
    const source = ctx!.createBufferSource();
    const gain = ctx!.createGain();
    source.buffer = buffer;
    source.loop = true;
    // MP3 adds a sliver of silence at each end, so loop inside it.
    source.loopStart = 0.08;
    source.loopEnd = buffer.duration - 0.08;
    gain.gain.value = 0;
    gain.gain.setTargetAtTime(0.35, ctx!.currentTime, 0.5);
    source.connect(gain).connect(master);
    source.start(0, 0.08);
    hum = { source, gain };
  }).catch(quiet);
}

/** The crowd gets louder as an attack builds. */
export function swell(up: boolean) {
  if (ctx && hum) hum.gain.gain.setTargetAtTime(up ? 0.8 : 0.35, ctx.currentTime, up ? 0.5 : 0.8);
}

export function stopCrowd(fade = 0.25) {
  playing = false;
  if (!ctx || !hum) return;
  hum.gain.gain.setTargetAtTime(0, ctx.currentTime, fade);
  hum.source.stop(ctx.currentTime + fade * 5);
  hum = null;
}

export function play(name: Noise, volume = 1, delay = 0) {
  if (!ctx) return;
  const at = ctx.currentTime + delay;
  load(name).then((buffer) => {
    const source = ctx!.createBufferSource();
    const gain = ctx!.createGain();
    source.buffer = buffer;
    gain.gain.value = volume;
    source.connect(gain).connect(master);
    source.start(Math.max(at, ctx!.currentTime));
  }).catch(quiet);
}
