// The loading screen's centrepiece: a hanging scroll, centred, where 道 (dō, "the way") paints itself
// stroke by stroke in step with the real progress. When everything is ready a faint circle pulses where
// the seal belongs; press (click or tap the scroll, or Enter or Space) and a hanko appears out of nowhere,
// slams down, and leaves William's red WW seal under 道, which opens the room.
// src/loader.ts owns the progress and everything that happens after the stamp.
//
// The strokes of 道 are from KanjiVG (http://kanjivg.tagaini.net), copyright Ulrich Apel, used under the
// Creative Commons Attribution-Share Alike 3.0 licence.
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { createRoot } from 'react-dom/client';
import type { loading } from '../loader';
import CountUp from './CountUp';
import './ticket.css';

type Link = typeof loading.ticket;

/** The twelve strokes of 道, in writing order, on KanjiVG's 109-unit square. */
const STROKES = [
  'M49.38,14.88c2.61,1.78,6.73,7.3,7.38,10.06',
  'M77.25,12.5c0.06,0.84-0.03,1.66-0.37,2.42c-1.38,3.08-3.38,6.7-6.63,10.2',
  'M42.06,32.6c1.75,0.45,4.97,0.38,6.7,0.2c9.99-1.05,25.86-2.93,36.82-3.2c2.91-0.07,4.8,0.15,6.12,0.44',
  'M64.26,33.62c0.25,0.1-0.23,1.75-0.39,2.04c-1.03,1.93-2.08,4.55-4.5,7.09',
  'M51.06,43.52c0.77,0.77,1.13,1.71,1.13,2.82c0,0.9-0.1,22.98-0.06,31.9c0.01,2.08,0.03,3.45,0.06,3.66',
  'M53.01,45.09c6.24-0.71,22.66-2.75,24.6-2.88c1.96-0.14,3.35,0.55,3.35,2.81c0,1.08-0.57,23.4-0.8,32.24c-0.05,2-0.09,3.28-0.12,3.43',
  'M52.9,55.9c6.1-0.4,20.85-2.15,26.64-2.34',
  'M53.11,67.65c6.85-0.47,19.47-1.75,26.13-1.75',
  'M53.36,79.25c5.14,0,18.66-1.07,25.31-1.07',
  'M19.75,20c3.38,1.75,8,6.12,9.5,8.75',
  'M13,51.53c2.25,0.86,3.75,0.43,4.75,0.22s9-3.47,10.5-3.9c2.96-0.85,4.22,0.21,2.44,3.03c-6.56,10.38-6.81,8.5-0.11,14.4c2.39,2.1,2.15,3.52-0.57,5.48C25.5,74,21.75,76.25,17.5,79.04',
  'M12.5,81.71c3.11-0.47,9.22-0.87,13.97-0.71c7.15,0.25,31.13,8.25,35.71,9.46C74.61,93.76,81.62,95.5,91,96.05',
];

const SEAL = `${import.meta.env.BASE_URL}seal-ww.png`;
const STAMP_MS = 900;      // the hanko's whole moment: appear, slam down, lift away
const PRESS_AT = 0.5;      // the share of that at which it meets the paper

/** The seal meeting the paper: a soft thud and a slap. */
function thunk() {
  try {
    const a = new AudioContext(), t = a.currentTime;
    const o = a.createOscillator(), g = a.createGain();
    o.frequency.setValueAtTime(170, t); o.frequency.exponentialRampToValueAtTime(60, t + 0.18);
    g.gain.setValueAtTime(0.7, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    o.connect(g).connect(a.destination); o.start(t); o.stop(t + 0.25);
    const n = a.createBuffer(1, a.sampleRate * 0.12, a.sampleRate), d = n.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (a.sampleRate * 0.012));
    const src = a.createBufferSource(), f = a.createBiquadFilter(), gn = a.createGain();
    src.buffer = n; f.type = 'bandpass'; f.frequency.value = 1200; gn.gain.value = 0.35;
    src.connect(f).connect(gn).connect(a.destination); src.start(t);
    setTimeout(() => void a.close(), 800);
  } catch { /* no audio: the seal is only for the eyes */ }
}

function Seal({ link }: { link: Link }) {
  const { progress, ready } = useSyncExternalStore(link.watch, link.get);
  const [stamping, setStamping] = useState(false);
  const [sealed, setSealed] = useState(false);
  const [nudge, setNudge] = useState(0);
  const [percent] = useState(() => document.querySelector('.loader-percent') as HTMLElement);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const stamp = () => {
    if (stamping) return;
    if (!ready) { setNudge((n) => n + 1); return; }   // still loading: the scroll only sways
    setStamping(true);
    setTimeout(() => { setSealed(true); thunk(); }, reduced ? 0 : STAMP_MS * PRESS_AT);
    setTimeout(() => link.torn(), reduced ? 0 : STAMP_MS + 350);
  };
  const stampRef = useRef(stamp);
  stampRef.current = stamp;

  // Once ready, Enter or Space presses the seal too.
  useEffect(() => {
    if (!ready) return undefined;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault();
      link.touched();
      stampRef.current();
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [ready, link]);

  const painted = (i: number) => Math.min(1, Math.max(0, progress * STROKES.length - i));

  return (
    <div className={`seal-open${ready ? ' ready' : ''}${stamping ? ' stamping' : ''}`}>
      {createPortal(<CountUp to={Math.round(progress * 100)} trigger="load" duration={0.35} suffix="%" />, percent)}

      <button
        type="button"
        key={nudge}
        className="scroll"
        data-nudged={nudge > 0 || undefined}
        aria-label={ready ? 'Press the seal to enter' : 'Loading'}
        aria-disabled={!ready}
        onPointerDown={link.touched}
        onClick={() => { link.touched(); stamp(); }}
      >
        <i className="scroll-rod" />
        <span className="scroll-paper">
          <svg viewBox="0 0 109 109" className="scroll-kanji" aria-hidden="true">
            {STROKES.map((d, i) => <path key={i} d={d} pathLength={1} style={{ strokeDashoffset: 1 - painted(i) }} />)}
          </svg>
          <span className="scroll-spot" aria-hidden="true" />
          <span className={`scroll-mark${sealed ? ' on' : ''}`} style={{ backgroundImage: `url(${SEAL})` }} aria-hidden="true" />
          {/* the hanko: nowhere to be seen until the press, then down onto the spot and away */}
          <span className="hanko" aria-hidden="true">
            <i className="hanko-knob" />
            <i className="hanko-body" />
            <i className="hanko-face" style={{ backgroundImage: `url(${SEAL})` }} />
          </span>
        </span>
        <i className="scroll-rod" />
      </button>
      <p className="hanko-cue" aria-hidden="true">Press to seal</p>
    </div>
  );
}

/** Same entry point as the ticket it replaces (src/main.ts mounts it into the loader). */
export function mountTicket(el: HTMLElement, link: Link) {
  const root = createRoot(el);
  root.render(<Seal link={link} />);
  el.classList.add('in', 'seal-mount');
  link.whenGone(() => root.unmount());
}
