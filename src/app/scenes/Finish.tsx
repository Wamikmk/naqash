// Finish scene (M3): gold outline pass, varnish, mohra polish, then the 3D reveal.
// SPEC 3.1 step 4. The draft stays the draft (profile.draftId) until the reveal, so leaving
// half way loses nothing: "Continue your piece" brings the player back to painting.

import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { go, ordersOn, reducedMotion, repo, updateProfile } from '../runtime';
import type { Profile } from '../../save/schema';
import type { Piece } from '../../game/types';
import { FinishView } from '../../engine/finishView';
import { docOf, withDoc } from '../../engine/graph';
import {
  allGold,
  assistedLevel,
  goldSequence,
  motifCount,
  POLISH_AUTO,
  POLISH_MIN,
  setAllGold,
  settle,
  VARNISH_AUTO,
  VARNISH_MIN,
} from '../../engine/finish';
import { surfaceFor } from '../../engine/surfaces';
import { ShowcaseView } from './Showcase';
import type { Order } from '../../game/orders';
import { findOrder } from '../../game/board';
import { gradePiece, type GradeResult } from '../../game/grader';
import { feedbackLine } from '../../game/feedback';
import { applyOrderResult, type Reward } from '../../game/economy';
import { UstadEye } from './Orders';
import { detectAll } from '../../game/detectors';
import { notebookPage, type NotebookPage } from '../../content/notebook';
import { isEmpty, recordFinished } from '../../game/progression';
import type { Unlock } from '../../content/cities';
import { listText, unlockNames } from '../unlockText';
import { GrandpaTip } from '../GrandpaTip';
import { haptic, play } from '../../audio/sfx';
import { factForReveal, markFactSeen } from '../../game/learning';
import type { Fact } from '../../content/facts';

interface Verdict { order: Order; grade: GradeResult; line: string; reward: Reward }

type Step = 'gold' | 'varnish' | 'polish' | 'reveal';
const STEPS: { id: Step; label: string }[] = [
  { id: 'gold', label: 'Gold' },
  { id: 'varnish', label: 'Varnish' },
  { id: 'polish', label: 'Polish' },
  { id: 'reveal', label: 'Reveal' },
];

export const FINISH_COINS = 5;

export function Finish({ profile }: { profile: Profile }) {
  const [piece, setPiece] = useState<Piece | null | undefined>(undefined);
  useEffect(() => {
    const id = profile.draftId;
    if (!id) return setPiece(null);
    void repo.loadPiece(id).then((p) => setPiece(p ?? null));
  }, []);
  if (piece === undefined) return <section class="scene"><p>Bringing your piece to the bench...</p></section>;
  if (piece === null) {
    return (
      <section class="scene">
        <p class="sub">There is no piece waiting to be finished.</p>
        <button onClick={() => go('workshop')}>Back to the workshop</button>
      </section>
    );
  }
  return <Bench profile={profile} initial={piece} />;
}

function Bench({ profile, initial }: { profile: Profile; initial: Piece }) {
  const reduced = reducedMotion(profile);
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<FinishView | null>(null);
  const piece = useRef<Piece>({ ...initial, finish: { varnish: 0, polish: 0 } });
  const [step, setStep] = useState<Step>('gold');
  const stepRef = useRef<Step>('gold');
  const [progress, setProgress] = useState(0);
  const [gilding, setGilding] = useState(false);
  const [done, setDone] = useState<Piece | null>(null);
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [pages, setPages] = useState<NotebookPage[]>([]); // notebook pages found by this piece
  const [gained, setGained] = useState<Unlock>({});
  const [fact, setFact] = useState<Fact | null>(null); // Ustad: one fact card per reveal (M7)
  const [, bump] = useState(0);
  const surface = surfaceFor(initial.objectType);

  useLayoutEffect(() => {
    if (step === 'reveal') return;
    const v = new FinishView(host.current!, piece.current, reduced);
    view.current = v;
    v.onProgress = (c) => {
      setProgress(c);
      if (stepRef.current === 'varnish' || stepRef.current === 'polish') play(stepRef.current);
    };
    return () => {
      v.destroy();
      view.current = null;
    };
  }, [step === 'reveal']);

  useLayoutEffect(() => {
    const v = view.current;
    if (!v || step === 'reveal') return;
    stepRef.current = step;
    v.setPiece(piece.current);
    v.setStep(step === 'gold' ? 'view' : step);
    v.onDone = () => {
      if (step === 'varnish') next(1);
      else if (step === 'polish') next(1);
    };
  }, [step]);

  async function savePiece(p: Piece) {
    piece.current = p;
    await repo.savePiece(p);
  }

  function gild(on: boolean) {
    if (gilding) return;
    const d0 = docOf(piece.current);
    if (!on) {
      void savePiece(withDoc(piece.current, setAllGold(d0, false)));
      view.current?.setPiece(piece.current);
      bump((n) => n + 1);
      return;
    }
    const ids = goldSequence(d0.nodes);
    const at = (i: number) => {
      const set = new Set(ids.slice(0, i));
      return withDoc(piece.current, { ...d0, nodes: d0.nodes.map((n) => (n.kind === 'motif' && set.has(n.id) ? { ...n, outline: 'gold' as const } : n)) });
    };
    const final = at(ids.length);
    setGilding(true);
    play('gold');
    view.current?.playGold(ids, at, () => {
      setGilding(false);
      bump((n) => n + 1);
    });
    void savePiece(final);
  }

  // Leave a step. `cov` is the coverage reached (1 when the step completed itself).
  function next(cov = progress) {
    if (step === 'gold') return setStep('varnish');
    if (step === 'varnish') {
      piece.current = { ...piece.current, finish: { varnish: settle(cov, VARNISH_AUTO), polish: 0 } };
      return setStep('polish');
    }
    if (step === 'polish') {
      piece.current = { ...piece.current, finish: { ...piece.current.finish, polish: settle(cov, POLISH_AUTO) } };
      void complete();
    }
  }

  // Reveal. For a piece made for a letter, Ustad's Eye grades it here (M5): the grade is saved on
  // the piece, the rewards and best stars on the profile, in the same update as the shelf.
  async function complete() {
    let finished: Piece = { ...piece.current, updatedAt: Date.now() };
    const order = findOrder(finished.orderId);
    let v: Verdict | null = null;
    if (order) {
      const mode = profile.settings.mode;
      const grade = gradePiece(finished, order, mode);
      const line = feedbackLine(grade, mode, finished.id);
      finished = { ...finished, grade: { stars: grade.stars, notes: [line] } };
      v = { order, grade, line, reward: applyOrderResult(profile, order, grade.stars).reward };
    }
    await repo.savePiece(finished);
    // Grandpa's notebook: a pattern found for the first time brings its page back.
    const found = detectAll(finished);
    const fresh = found.filter((id) => !profile.codex.includes(id));
    // Every finished piece counts towards the Srinagar ladder (M6); new tools are named on the card.
    setGained(recordFinished(profile).gained);
    const card = ordersOn(profile) && profile.settings.mode === 'ustad' ? factForReveal(profile) : null;
    setFact(card);
    updateProfile((p) => {
      const graded = order && v ? applyOrderResult(p, order, v.grade.stars).profile : p;
      const base = recordFinished(graded).profile;
      return {
        ...base,
        codex: [...base.codex, ...found.filter((id) => !base.codex.includes(id))],
        draftId: undefined,
        shelf: base.shelf.includes(finished.id) ? base.shelf : [...base.shelf, finished.id],
        coins: base.coins + FINISH_COINS,
        ...(card ? { flags: markFactSeen(base, card.id).flags } : {}),
      };
    });
    setVerdict(v);
    setPages(fresh.map(notebookPage).filter((x): x is NotebookPage => !!x));
    setDone(finished);
    setStep('reveal');
    play('reveal');
    haptic([15, 60, 15]);
  }

  async function backToPaint() {
    await savePiece({ ...piece.current, finish: { varnish: 0, polish: 0 } });
    go('paint');
  }

  const motifs = motifCount(piece.current.nodes);
  const gold = allGold(piece.current.nodes);
  const anyGold = piece.current.nodes.some((n) => n.kind === 'motif' && n.outline === 'gold');
  const min = step === 'varnish' ? VARNISH_MIN : POLISH_MIN;
  const pct = Math.round(Math.min(1, progress) * 100);

  return (
    <section class="scene finish">
      <div class="topbar">
        {step !== 'reveal' ? (
          <button class="back" onClick={() => void backToPaint()} disabled={gilding}>Back to painting</button>
        ) : (
          <span />
        )}
      </div>
      <ol class="steps" aria-label="Finishing steps">
        {STEPS.map((s, i) => {
          const cur = STEPS.findIndex((x) => x.id === step);
          return (
            <li key={s.id} class={i === cur ? 'on' : i < cur ? 'done' : ''} aria-current={i === cur ? 'step' : undefined}>
              {s.label}
            </li>
          );
        })}
      </ol>

      {step !== 'reveal' && <div ref={host} class={`canvas-host ${surface.shape}`} role="img" aria-label="Your piece on the finishing bench" data-testid="finish-canvas" />}

      {step === 'gold' && (
        <>
          <h2>Gold outline</h2>
          <GrandpaTip profile={profile} id="finish" />
          <p class="sub">
            {motifs === 0
              ? 'No motifs to outline on this piece. The gold rim is already there.'
              : 'A thin gold line round every flower makes the colours sing. The masters drew it with the finest brush.'}
          </p>
          <div class="choice-row">
            {motifs > 0 && !gold && (
              <button class="primary" onClick={() => gild(true)} disabled={gilding} data-testid="gild">
                {gilding ? 'Gilding...' : 'Gild every motif'}
              </button>
            )}
            {anyGold && !gilding && (
              <button onClick={() => gild(false)}>Remove gold</button>
            )}
          </div>
          <div class="footer">
            <button class="primary" onClick={() => next()} disabled={gilding} data-testid="next">Next: varnish</button>
          </div>
        </>
      )}

      {(step === 'varnish' || step === 'polish') && (
        <>
          <h2>{step === 'varnish' ? 'Varnish' : 'Polish with the mohra'}</h2>
          <p class="sub">
            {step === 'varnish'
              ? 'Spread the varnish with your finger, all over, the way artisans spread it by hand.'
              : 'Rub the stone over the varnish, round and round, until it shines.'}
          </p>
          <div class="meter" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label={step === 'varnish' ? 'Varnish spread' : 'Polish'}>
            <span style={{ width: `${pct}%` }} />
          </div>
          <div class="footer">
            <button class="primary" onClick={() => next()} disabled={progress < min} data-testid="next">
              {progress < min ? `Keep going (${pct}%)` : step === 'varnish' ? 'Next: polish' : 'Reveal it'}
            </button>
            {progress < min && (
              <button onClick={() => next(assistedLevel(progress, min))} data-testid="assist">
                {step === 'varnish' ? 'Varnish it for me' : 'Polish it for me'}
              </button>
            )}
          </div>
          {progress >= min && progress < (step === 'varnish' ? VARNISH_AUTO : POLISH_AUTO) && (
            <p class="sub hint">{step === 'varnish' ? 'The bare patches stay matt.' : 'More rubbing, more shine.'}</p>
          )}
        </>
      )}

      {step === 'reveal' && done && (
        <>
          <h2>Finished!</h2>
          <ShowcaseView piece={done} reducedMotion={reduced}>
            {verdict && <UstadEye {...verdict} mode={profile.settings.mode} />}
            {pages.map((pg) => (
              <div class="notebook-page" key={pg.id} data-testid="notebook-page">
                <small>New notebook page</small>
                <strong>
                  {pg.name}
                  {pg.english && <em> ({pg.english})</em>}
                </strong>
                <p>"{pg.page}"</p>
              </div>
            ))}
            {fact && (
              <div class="fact-card" data-testid="fact-card">
                <small>From the notebook's margins</small>
                <strong>{fact.title}</strong>
                <p>{fact.text}</p>
                <a href={fact.source.url} target="_blank" rel="noopener noreferrer">{fact.source.name}</a>
              </div>
            )}
            <p class="sub center-text">It is on your shelf now.{ordersOn(profile) ? ` +${FINISH_COINS} coins` : ''}</p>
            {ordersOn(profile) && !isEmpty(gained) && (
              <p class="unlock-note center-text" data-testid="unlocked">New on the bench: {listText(unlockNames(gained))}</p>
            )}
            <div class="footer">
              <button onClick={() => go('shelf')}>See the shelf</button>
              {verdict ? (
                <button class="primary" onClick={() => go('orders')}>Back to the letters</button>
              ) : (
                <button class="primary" onClick={() => go('paint')}>Paint another</button>
              )}
            </div>
            <button class="link" onClick={() => go('workshop')}>Back to the workshop</button>
          </ShowcaseView>
        </>
      )}
    </section>
  );
}

