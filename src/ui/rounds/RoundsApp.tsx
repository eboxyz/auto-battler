/** The rounds mode: holds and saves its run, and shows the shop, the fight, house rules or the result. */
import { useState, type ReactNode } from 'react';
import { CHARACTERS } from '../../game/content/characters';
import type { PackId } from '../../game/content/types';
import type { Store } from '../../game/profile/save';
import { newSeed } from '../../game/run/rng';
import { BIG_RULES, GROWTH, ROUNDS_ITEMS } from '../../game/rounds/content';
import { act, battleInput, levelOf, newRounds, rival, skillOf, starOf, type Action } from '../../game/rounds/rounds';
import { ROUNDS } from '../../game/rounds/rivals';
import { saveRounds } from '../../game/rounds/save';
import type { RoundsRun } from '../../game/rounds/types';
import { grownText, rivalChips, roundsBonuses } from '../../game/rounds/view';
import { BattleView } from '../battle/BattleView';
import { GROUP_LABEL, GROUP_SEAL } from '../components/BonusChips';
import { BottomBar, Gold, ItemIcon } from '../run/common';
import { Figure } from '../run/street';
import { Line } from './board';
import { Health, RoundPips, RoundsShop } from './RoundsShop';
import './rounds.css';

export const startRounds = (packs: PackId[]) => {
  const seed = newSeed();
  return newRounds({ seed, packs, id: `${Date.now().toString(36)}-${seed.toString(36)}` });
};

export function RoundsApp({ initial, packs, store, onMenu }: { initial: RoundsRun; packs: PackId[]; store: Store | null; onMenu: () => void }) {
  const [run, setRun] = useState(initial);
  const commit = (next: RoundsRun) => {
    setRun(next);
    saveRounds(store, next.phase.kind === 'over' ? null : next);
  };
  const send = (a: Action): string | null => {
    try {
      commit(act(run, a));
      return null;
    } catch (e) {
      return e instanceof Error ? e.message : String(e);
    }
  };

  const p = run.phase;
  if (p.kind === 'fight') {
    const r = rival(run);
    // The same deterministic battle the screen plays, settled ahead of time so the result can say what it cost.
    const after = act(run, { type: 'fight_done' });
    const last = after.last!;
    const leave = after.phase.kind === 'over' ? 'See how it ended' : after.phase.kind === 'rule' ? 'Choose a house rule' : 'Back to the shop';
    const grew = last.grew.map((g) => `${CHARACTERS[g.charId]!.name} grew${g.stacks > 1 ? ` ×${g.stacks}` : ''}`).join(', ');
    return (
      <BattleView
        key={`${run.round}-${run.tries}`}
        input={battleInput(run)}
        scene={{ title: r.name, mechanic: r.mechanic, area: r.area, night: r.night }}
        bonuses={{ you: roundsBonuses(run, true), them: rivalChips(r) }}
        next={{ win: leave, lose: leave }}
        reward={
          <>
            <Gold n={last.income.reduce((s, x) => s + x.gold, 0)} />
            {grew && <span> {grew}</span>}
          </>
        }
        setback={
          <>
            You lose {last.lost} health. {after.health > 0 ? `${after.health} left.` : 'That was the last of it.'}
            {grew && ` ${grew}.`}
          </>
        }
        onContinue={() => commit(after)}
      />
    );
  }
  if (p.kind === 'rule') return <RulePick run={run} offer={p.offer} onPick={(id) => send({ type: 'rule', id })} />;
  if (p.kind === 'over') return <Over run={run} won={p.won} onAgain={() => commit(startRounds(packs))} onMenu={onMenu} />;
  return <RoundsShop key={`${run.round}-${run.tries}`} run={run} send={send} onMenu={onMenu} />;
}

function Top({ run, title }: { run: RoundsRun; title: string }) {
  return (
    <header className="st-head">
      <div className="st-head-row">
        <div className="st-where">
          <span className="st-tag">
            <span className="st-tag-text">Round {run.round}</span>
            <RoundPips run={run} />
          </span>
          <h1 className="st-title" data-long={title.length > 15 || undefined}>
            {title}
          </h1>
        </div>
        <Health n={run.health} />
      </div>
    </header>
  );
}

function RulePick({ run, offer, onPick }: { run: RoundsRun; offer: string[]; onPick: (id: string) => void }) {
  const [picked, setPicked] = useState<string | null>(null);
  const star = starOf(run);
  return (
    <main className="screen picks street rounds">
      <Top run={run} title="New house rule" />
      <p className="pick-intro">It lasts the rest of the run.{star && star.items.length > 0 && ` Your star is ${CHARACTERS[star.charId]!.name}.`}</p>
      <div className="rule-cards" role="radiogroup" aria-label="House rules">
        {offer.map((id) => {
          const m = BIG_RULES[id]!;
          return (
            <button key={id} className="rule-card" role="radio" aria-checked={picked === id} data-group={m.group} onClick={() => setPicked(id)}>
              <span className="rule-seal" aria-hidden>
                {GROUP_SEAL[m.group]}
              </span>
              <span className="rule-body">
                <span className="rule-head">
                  <strong>{m.name}</strong>
                  <small>{GROUP_LABEL[m.group]}</small>
                </span>
                <span className="rule-text">{m.text}.</span>
              </span>
            </button>
          );
        })}
      </div>
      <BottomBar>
        <button className="btn primary wide" disabled={!picked} onClick={() => picked && onPick(picked)}>
          {picked ? `Take ${BIG_RULES[picked]!.name}` : 'Pick one'}
        </button>
      </BottomBar>
    </main>
  );
}

function Over({ run, won, onAgain, onMenu }: { run: RoundsRun; won: boolean; onAgain: () => void; onMenu: () => void }) {
  const star = starOf(run) ?? run.fighters[0];
  const grown = star && grownText(star);
  const rest: ReactNode = run.fighters.filter((f) => f !== star && f.slot.zone !== 'reserve').length > 0 && <Line list={run.fighters.filter((f) => f !== star && f.slot.zone !== 'reserve').map((f) => ({ id: f.charId, note: `Level ${levelOf(f.copies)}` }))} />;
  return (
    <main className="screen street rounds rd-over" data-won={won || undefined}>
      <h1>{won ? 'The city is yours' : `Beaten in round ${run.round}`}</h1>
      <p className="pick-intro">
        {won ? `All ${ROUNDS} rounds, with ${run.health} health to spare.` : `${run.log.filter((l) => l.won).length} rounds won.`}
      </p>
      <RoundPips run={run} />
      {star && (
        <section className="rd-hero" aria-label="Your star">
          <span className="rd-rays" aria-hidden />
          <span className="rd-levelup-fig" aria-hidden>
            <Figure id={star.charId} />
          </span>
          <strong>{CHARACTERS[star.charId]!.name}</strong>
          <span>
            Level {levelOf(star.copies)} · {skillOf(star).name}
          </span>
          <span className="rd-hero-items">
            {star.items.map((id, i) => (
              <span key={i}>
                <ItemIcon id={id} /> {ROUNDS_ITEMS[id]!.name}
              </span>
            ))}
          </span>
          {grown ? <em>{grown}</em> : GROWTH[star.charId] ? null : <em>Try building someone who grows next time.</em>}
        </section>
      )}
      {rest}
      <BottomBar>
        <button className="btn" onClick={onMenu}>
          Menu
        </button>
        <button className="btn primary wide" onClick={onAgain}>
          Run it again
        </button>
      </BottomBar>
    </main>
  );
}
