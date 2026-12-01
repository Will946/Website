// The loading screen's centrepiece: a hanging scroll where 道 (dō, "the way") paints itself stroke by
// stroke in step with the real progress, and a taiko drum beside it. When everything is ready a red seal
// stamps the scroll and the drum lights up; striking it (click, tap, Enter or Space) booms, and the boom
// opens the room. src/loader.ts owns the progress and everything that happens after the strike.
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

/** The drum's DON: the skin's thump, the shell's boom, a slap of the stick. */
function boom() {
  try {
    const a = new AudioContext();
    const t = a.currentTime;
    const tone = (from: number, to: number, dur: number, gain: number) => {
      const o = a.createOscillator(), g = a.createGain();
      o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + dur);
      g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur + 0.05);
    };
    tone(118, 44, 0.9, 0.9);
    tone(236, 90, 0.14, 0.35);
    const n = a.createBuffer(1, a.sampleRate * 0.25, a.sampleRate), d = n.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (a.sampleRate * 0.03));
    const src = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
    src.buffer = n; f.type = 'bandpass'; f.frequency.value = 320; g.gain.value = 0.5;
    src.connect(f).connect(g).connect(a.destination); src.start(t);
    setTimeout(() => void a.close(), 1500);
  } catch { /* no audio: the boom is only for the ears */ }
}

function Drum({ link }: { link: Link }) {
  const { progress, ready } = useSyncExternalStore(link.watch, link.get);
  const [struck, setStruck] = useState(false);
  const [tapped, setTapped] = useState(0);
  const [percent] = useState(() => document.querySelector('.loader-percent') as HTMLElement);
  const button = useRef<HTMLButtonElement>(null);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Once ready, the drum takes the keyboard's focus, so Enter or Space strikes it.
  useEffect(() => { if (ready) button.current?.focus({ preventScroll: true }); }, [ready]);

  const strike = () => {
    if (struck) return;
    if (!ready) { setTapped((n) => n + 1); return; }   // still loading: only a little wobble
    setStruck(true);
    boom();
    setTimeout(() => link.torn(), reduced ? 0 : 420);
  };

  // each stroke paints once the progress reaches its share of the character
  const painted = (i: number) => Math.min(1, Math.max(0, progress * STROKES.length - i));

  return (
    <div className="dojo-open" onPointerDownCapture={link.touched} onPointerUpCapture={link.touched} onKeyDownCapture={link.touched}>
      {createPortal(<CountUp to={Math.round(progress * 100)} trigger="load" duration={0.35} suffix="%" />, percent)}

      <div className={`scroll${ready ? ' done' : ''}`} aria-hidden="true">
        <i className="scroll-rod" />
        <div className="scroll-paper">
          <svg viewBox="0 0 109 109" className="scroll-kanji">
            {STROKES.map((d, i) => (
              <path key={i} d={d} pathLength={1} style={{ strokeDashoffset: 1 - painted(i) }} />
            ))}
          </svg>
          <b className="scroll-seal">黃</b>
        </div>
        <i className="scroll-rod bottom" />
      </div>

      <div className="drum-wrap">
        <button
          ref={button}
          type="button"
          className={`drum${ready ? ' ready' : ''}${struck ? ' struck' : ''}`}
          key={tapped}
          data-tapped={tapped > 0 || undefined}
          onClick={strike}
          aria-label={ready ? 'Strike the drum to enter' : 'Loading'}
          aria-disabled={!ready}
        >
          <svg viewBox="0 0 200 200" aria-hidden="true">
            <ellipse cx="100" cy="186" rx="70" ry="9" className="drum-shadow" />
            <circle cx="100" cy="96" r="88" className="drum-shell" />
            {Array.from({ length: 28 }, (_, k) => {
              const a = (k / 28) * Math.PI * 2;
              return <circle key={k} cx={100 + Math.cos(a) * 79} cy={96 + Math.sin(a) * 79} r="2.6" className="drum-tack" />;
            })}
            <circle cx="100" cy="96" r="71" className="drum-head" />
            <g transform="translate(100 96)">
              {/* mitsudomoe: three commas swirling round the centre */}
              {[0, 1, 2].map((k) => (
                <g key={k} transform={`rotate(${k * 120})`} className={k === 0 ? 'tomoe red' : 'tomoe'}>
                  <circle cx="0" cy="-30" r="15" />
                  <path d="M0,-45 A45,45 0 0 1 36.25,16.9 A31.5,31.5 0 0 0 0,-15 Z" />
                </g>
              ))}
            </g>
            <circle cx="100" cy="96" r="71" className="drum-ring" />
          </svg>
        </button>
        <p className={`drum-cue${ready && !struck ? ' in' : ''}`} aria-hidden="true">Strike the drum</p>
      </div>
    </div>
  );
}

/** Same entry point as the ticket it replaces (src/main.ts mounts it into the loader). */
export function mountTicket(el: HTMLElement, link: Link) {
  const root = createRoot(el);
  root.render(<Drum link={link} />);
  el.classList.add('in', 'drum-mount');
  link.whenGone(() => root.unmount());
}
