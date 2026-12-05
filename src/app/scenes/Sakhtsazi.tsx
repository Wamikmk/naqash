// Sakhtsazi (M4): the body is made before it is painted. Seven short steps, about a minute in
// all, never more than 90 seconds: each step's "Next" unlocks early at its threshold, and always
// once its time budget runs out. Until then a visible "Skip this step" lets a player move on at
// once (the grade counts only what they did), so nobody waits on a timer they cannot see.
// The canvas is driven by SakhtsaziView; Preact renders the text.

import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { SakhtsaziView } from '../../sakhtsazi/view';
import { haptic, play, type Sfx } from '../../audio/sfx';
import { gradeLabel, gradeLine, mouldGrade, STEPS, type Scores, type StepId } from '../../sakhtsazi/logic';
import { surfaceFor, type PaintableType } from '../../engine/surfaces';

export interface BodyResult {
  grade: number;
  scores: Scores;
}

interface Props {
  objectType: PaintableType;
  seed: string;
  reducedMotion: boolean;
  onDone: (r: BodyResult) => void;
  onBack: () => void;
}

const AUTO_NEXT_MS = 450; // a short beat after a step completes itself
// The sound of each step (M8). Drying in the sun is quiet: one soft tap.
const STEP_SFX: Record<StepId, Sfx> = { tear: 'tear', soak: 'soak', pound: 'pound', press: 'press', dry: 'tap', saw: 'saw', smooth: 'smooth' };

export function Sakhtsazi({ objectType, seed, reducedMotion, onDone, onBack }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<SakhtsaziView | null>(null);
  const scores = useRef<Scores>({ pound: 0, press: 0, saw: 0, smooth: 0 });
  const [i, setI] = useState(0);
  const [progress, setProgress] = useState(0);
  const [overBudget, setOverBudget] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [finishing, setFinishing] = useState(false); // dry or saw is ending by itself after a nudge
  const [result, setResult] = useState<BodyResult | null>(null);
  const step = STEPS[i];
  const stepRef = useRef<StepId>(step.id);
  // Keyboard focus: Skip vanishes and Next goes grey as steps change. When the control the player
  // had focused goes away, move focus to the next live button (or the heading while none is live),
  // so a keyboard or screen reader player is never dropped back at the top of the page.
  const footer = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const keep = useRef<HTMLElement | null>(null);
  const onFooterFocus = (e: FocusEvent) => {
    keep.current = e.target as HTMLElement;
  };

  useLayoutEffect(() => {
    const v = new SakhtsaziView(host.current!, surfaceFor(objectType), seed, reducedMotion);
    view.current = v;
    v.onProgress = (p) => {
      setProgress(p);
      play(STEP_SFX[stepRef.current]);
    };
    return () => {
      v.destroy();
      view.current = null;
    };
  }, []);

  useLayoutEffect(() => {
    const v = view.current;
    if (!v || result) return;
    setOverBudget(false);
    setCompleted(false);
    setFinishing(false);
    v.setStep(step.id);
    stepRef.current = step.id;
    let auto = 0;
    v.onDone = () => {
      setCompleted(true);
      haptic(20);
      auto = window.setTimeout(() => advance(step.id), AUTO_NEXT_MS);
    };
    const budget = window.setTimeout(() => setOverBudget(true), step.budgetMs);
    return () => {
      clearTimeout(auto);
      clearTimeout(budget);
    };
  }, [i, result]);

  function advance(id: StepId) {
    const v = view.current;
    if (!v) return;
    if (id === 'pound' || id === 'press' || id === 'saw' || id === 'smooth') scores.current = { ...scores.current, [id]: v.scoreOf(id) };
    if (i + 1 < STEPS.length) return setI(i + 1);
    const sc = scores.current;
    setResult({ grade: mouldGrade(sc), scores: sc });
  }

  function next() {
    // Stopping the saw short still parts the halves, and the mould still dries: those steps end
    // by themselves a moment later.
    if (!completed && view.current?.nudge()) return setFinishing(true);
    advance(step.id);
  }

  const canNext = completed || progress >= step.min || overBudget;
  const pct = Math.round(Math.min(1, progress) * 100);

  useEffect(() => {
    if (result) view.current?.destroy();
  }, [result]);

  useLayoutEffect(() => {
    const k = keep.current;
    if (!k) return;
    const active = document.activeElement;
    const parked = k === heading.current && active === k;
    const dropped = (!k.isConnected || (k as HTMLButtonElement).disabled) && (!active || active === document.body || active === k);
    if (!parked && !dropped) return;
    const target = footer.current?.querySelector<HTMLButtonElement>('button:not(:disabled)') ?? heading.current;
    if (!target || target === active) return;
    target.focus({ preventScroll: true });
    keep.current = target;
  });

  if (result) {
    return (
      <section class="scene sakhtsazi">
        <h2 ref={heading} tabIndex={-1}>The body is ready</h2>
        <p class="grade-big" data-testid="mould-grade">
          {gradeLabel(result.grade)} <small>({Math.round(result.grade * 100)}%)</small>
        </p>
        <p class="sub center-text">{gradeLine(result.scores)}</p>
        <ul class="score-list">
          {(['pound', 'press', 'saw', 'smooth'] as const).map((k) => (
            <li key={k}>
              <span>{STEPS.find((s) => s.id === k)!.label}</span>
              <span class="meter"><span style={{ width: `${Math.round(result.scores[k] * 100)}%` }} /></span>
            </li>
          ))}
        </ul>
        <p class="sub center-text">A smoother body shows fewer lumps under the paint.</p>
        <div class="footer" ref={footer} onFocusIn={onFooterFocus}>
          <button class="primary" onClick={() => onDone(result)} data-testid="to-base">Choose the base coat</button>
        </div>
      </section>
    );
  }

  return (
    <section class="scene sakhtsazi">
      <div class="topbar">
        <button class="back" onClick={onBack}>Back</button>
      </div>
      <ol class="steps small" aria-label="Making the body">
        {STEPS.map((s, k) => (
          <li key={s.id} class={k === i ? 'on' : k < i ? 'done' : ''} aria-current={k === i ? 'step' : undefined}>
            {s.label}
          </li>
        ))}
      </ol>
      <div ref={host} class="stage-host" />
      <h2 ref={heading} tabIndex={-1}>{step.title}</h2>
      <p class="sub">{step.hint}</p>
      <div class="meter" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label={step.label}>
        <span style={{ width: `${pct}%` }} />
      </div>
      <div class="footer" ref={footer} onFocusIn={onFooterFocus}>
        <button class="primary" onClick={next} disabled={!canNext || completed || finishing} data-testid="sak-next">
          {completed ? 'Done!' : finishing ? (step.id === 'dry' ? 'Drying in the sun...' : 'Sawing...') : canNext ? (i + 1 < STEPS.length ? 'Next' : 'Finish the body') : `Keep going (${pct}%)`}
        </button>
        {!canNext && !completed && !finishing && (
          <button onClick={next} data-testid="sak-skip">Skip this step</button>
        )}
      </div>
    </section>
  );
}
