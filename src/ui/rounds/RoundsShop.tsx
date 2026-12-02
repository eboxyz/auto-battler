/**
 * The rounds mode's one screen between fights: who's next, your bonuses and build, the crew, four
 * recruits for hire, and the two ways to spend the rest (reroll, or grow the crew). Fight starts here.
 */
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { CHARACTERS } from '../../game/content/characters';
import { BUILDS, ROUNDS_ITEMS } from '../../game/rounds/content';
import { buyProblem, fightProblem, levelOf, MAX_CREW, owned, rerollCost, rival, START_HEALTH, STUDY_COST, toNext, XP_TO_NEXT, type Action } from '../../game/rounds/rounds';
import { isBoss, ROUNDS } from '../../game/rounds/rivals';
import type { Fighter, RoundsRun, Slot } from '../../game/rounds/types';
import { roundsBonuses } from '../../game/rounds/view';
import { artUrl } from '../art';
import { BonusChips } from '../components/BonusChips';
import { BottomBar, Gold, useGoldPulse } from '../run/common';
import { Figure } from '../run/street';
import { Crew, type Mode } from './board';
import { LevelUp } from './LevelUp';
import { BagSheet, BonusSheet, BuildSheet, FighterSheet, lights, LootSheet, OfferSheet, RivalSheet, SellButton, type ShopCtx } from './sheets';

type Sel = { kind: 'fighter'; id: string } | { kind: 'offer'; i: number } | { kind: 'bag'; for?: string } | { kind: 'loot' } | { kind: 'build' } | { kind: 'bonus'; id: string } | { kind: 'rival' } | null;

export function Health({ n }: { n: number }) {
  return (
    <span className="st-gold rd-health" data-low={n <= 7 || undefined} role="img" aria-label={`${n} of ${START_HEALTH} health`}>
      <small aria-hidden>Health</small>
      <b aria-hidden>{n}</b>
    </span>
  );
}

/** Twelve pips: rounds won, lost, the one ahead, and the three bosses. */
export function RoundPips({ run }: { run: RoundsRun }) {
  return (
    <span className="rd-pips" role="img" aria-label={`Round ${run.round} of ${ROUNDS}`}>
      {Array.from({ length: ROUNDS }, (_, i) => {
        const tries = run.log.filter((l) => l.round === i + 1);
        return <i key={i} data-boss={isBoss(i + 1) || undefined} data-state={tries.length ? (tries[tries.length - 1]!.won ? 'won' : 'lost') : i + 1 === run.round ? 'now' : 'later'} />;
      })}
    </span>
  );
}

export function RoundsShop({ run, send, onMenu }: { run: RoundsRun; send: (a: Action) => string | null; onMenu: () => void }) {
  const [sel, setSel] = useState<Sel>(run.round === 1 && !run.build && !run.fighters.length ? { kind: 'build' } : run.loot ? { kind: 'loot' } : null);
  const [mode, setMode] = useState<Mode>(null);
  const [note, say] = useState<string | null>(null);
  const [flash, setFlash] = useState<{ id: string; n: number } | null>(null);
  const [levelled, setLevelled] = useState<string | null>(null);
  const [sure, setSure] = useState<string | null>(null);
  const opener = useRef<HTMLElement | null>(null);
  const pulse = useGoldPulse(run.gold);
  const r = rival(run);
  const cost = rerollCost(run);
  const bonuses = roundsBonuses(run);
  const build = run.build ? BUILDS[run.build]! : null;
  const problem = fightProblem(run);
  const backdrop = artUrl('areas', `${r.area}_${r.night ? 'night' : 'day'}`);
  const scene = artUrl('scenes', 'shop');

  useEffect(() => {
    if (!flash) return;
    const t = setTimeout(() => setFlash(null), 1600);
    return () => clearTimeout(t);
  }, [flash]);
  useEffect(() => {
    if (!sure) return;
    const t = setTimeout(() => setSure(null), 4000);
    return () => clearTimeout(t);
  }, [sure]);

  const open = (s: Sel) => {
    opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setMode(null);
    say(null);
    setSel(s);
  };
  const close = () => {
    setSel(null);
    setMode(null);
    if (opener.current?.isConnected) opener.current.focus({ preventScroll: true });
  };
  const mark = (id: string) => setFlash({ id, n: Date.now() });
  const ctx: ShopCtx = { run, send, close, say };
  const name = (id: string) => CHARACTERS[id]!.name;

  const give = (bag: number, charId: string) => {
    const before = owned(run, charId)!.items.length;
    const item = run.bag[bag]!;
    const err = send({ type: 'give', bag, charId });
    if (err) return say(err);
    close();
    mark(charId);
    // Two basics combining leave the count the same.
    const made = before > 0 && ROUNDS_ITEMS[item] && !ROUNDS_ITEMS[item]!.from && owned(run, charId)!.items.some((x) => !ROUNDS_ITEMS[x]!.from);
    say(made ? `${name(charId)} combined two items.` : `${name(charId)} carries ${ROUNDS_ITEMS[item]!.name}.`);
  };

  const onSpot = (slot: Slot, f: Fighter | undefined) => {
    if (mode?.kind === 'move') {
      const mover = owned(run, mode.charId)!;
      if (f === mover) return close();
      const err = send({ type: 'move', from: mover.slot, to: slot });
      if (err) return say(err);
      close();
      mark(mover.charId);
    } else if (mode?.kind === 'give') {
      if (f) give(mode.bag, f.charId);
      else say('Tap a fighter to give it to.');
    } else if (f) {
      if (sel?.kind === 'fighter' && sel.id === f.charId) close();
      else open({ kind: 'fighter', id: f.charId });
    } else if (sel) close();
  };

  const bought = (charId: string, before: Fighter | undefined) => {
    close();
    mark(charId);
    const lv = before ? levelOf(before.copies) : 0;
    const now = before ? levelOf(before.copies + 1) : 1;
    if (now === 3 && lv < 3) setLevelled(charId);
    else if (before) say(now > lv ? `${name(charId)} reached level ${now}!` : `${name(charId)}: ${toNext(before.copies + 1)} more to level ${now + 1}.`);
    else say(`${name(charId)} joined your crew.`);
  };

  const fighter = sel?.kind === 'fighter' ? owned(run, sel.id) : undefined;
  let sheet = null;
  if (mode)
    sheet = (
      <div className="mode-bar" role="group" aria-label="Choose who">
        <p>{mode.kind === 'move' ? `Moving ${name(mode.charId)}: tap a lit spot.` : `Giving ${ROUNDS_ITEMS[run.bag[mode.bag]!]?.name ?? 'it'}: tap a fighter.`}</p>
        <button className="btn" onClick={close}>
          Cancel
        </button>
      </div>
    );
  else if (sel?.kind === 'offer') sheet = <OfferSheet key={sel.i} ctx={ctx} i={sel.i} onBought={bought} />;
  else if (fighter)
    sheet = (
      <FighterSheet
        key={fighter.charId}
        ctx={ctx}
        f={fighter}
        onMove={() => (setSel(null), setMode({ kind: 'move', charId: fighter.charId }))}
        onGive={() => open({ kind: 'bag', for: fighter.charId })}
        sell={
          <SellButton
            f={fighter}
            sure={sure === fighter.charId}
            onSell={() => {
              if (sure !== fighter.charId) return setSure(fighter.charId);
              const err = send({ type: 'sell', charId: fighter.charId });
              close();
              say(err ?? `Sold ${name(fighter.charId)}.${fighter.items.length ? ' Their items are in your bag.' : ''}`);
            }}
          />
        }
      />
    );
  else if (sel?.kind === 'loot' && run.loot) sheet = <LootSheet ctx={ctx} onPicked={(id) => (close(), mark('bag'), say(`${ROUNDS_ITEMS[id]!.name} is in your bag.`))} />;
  else if (sel?.kind === 'bag') sheet = <BagSheet key={sel.for ?? ''} ctx={ctx} forId={sel.for} onGive={(bag) => (sel.for ? give(bag, sel.for) : (setSel(null), setMode({ kind: 'give', bag })))} />;
  else if (sel?.kind === 'build') sheet = <BuildSheet ctx={ctx} onDone={() => (run.loot && !run.fighters.length ? open({ kind: 'loot' }) : close())} />;
  else if (sel?.kind === 'bonus') sheet = <BonusSheet key={sel.id} ctx={ctx} id={sel.id} />;
  else if (sel?.kind === 'rival')
    sheet = (
      <RivalSheet
        ctx={ctx}
        leave={
          <button className="btn" onClick={onMenu}>
            Leave for now
          </button>
        }
      />
    );

  return (
    <main className="screen shop street rounds" style={{ '--backdrop': backdrop ? `url(${backdrop})` : 'none' } as CSSProperties}>
      <header className="st-head">
        <div className="st-head-row">
          <button className="rd-next" onClick={() => open({ kind: 'rival' })} aria-label={`Next: ${r.name}, round ${run.round} of ${ROUNDS}${r.boss ? ', a boss' : ''}. See who you face`}>
            <span className="st-tag">
              <span className="st-tag-text">{run.tries > 0 ? 'Try again' : r.boss ? 'Boss' : `Round ${run.round}`}</span>
              <RoundPips run={run} />
            </span>
            <span className="st-title" data-long={r.name.length > 13 || undefined}>
              {r.name} <i aria-hidden>▸</i>
            </span>
          </button>
          <Health n={run.health} />
          <span className="st-gold" key={pulse} data-pulse={pulse > 0 || undefined} role="img" aria-label={`${run.gold} gold`}>
            <small aria-hidden>Gold</small>
            <b aria-hidden>{run.gold}</b>
          </span>
        </div>
      </header>
      <div className="crew-banner">
        <div className="bonus-bar">
          <div className="bonus-scroll">
            <BonusChips list={bonuses} label="Your bonuses" selected={sel?.kind === 'bonus' ? sel.id : null} onTap={(x) => (sel?.kind === 'bonus' && sel.id === x.id ? close() : open({ kind: 'bonus', id: x.id }))} />
          </div>
          <button className="plan-button" data-empty={!build || undefined} aria-pressed={sel?.kind === 'build'} aria-label={build ? `Your build: ${build.name}` : 'Pick a build'} onClick={() => (sel?.kind === 'build' ? close() : open({ kind: 'build' }))}>
            <span aria-hidden>{build ? `★ ${name(build.star)}` : '★ Pick a'}</span>
            <b aria-hidden>{build ? `${build.fighters.filter((id) => owned(run, id)).length}/6` : 'build'}</b>
          </button>
        </div>
      </div>
      <Crew run={run} mode={mode} selected={sel?.kind === 'fighter' ? sel.id : mode?.kind === 'move' ? mode.charId : null} flash={flash} wantBag={!!run.loot} onSpot={onSpot} onBag={() => open(run.loot ? { kind: 'loot' } : { kind: 'bag' })} />

      <section className="store" aria-label="For hire" style={{ '--scene': scene ? `url(${scene})` : 'none' } as CSSProperties}>
        <div className="store-row" data-count="4">
          {run.offers.map((_, i) => (
            <OfferTag key={i} run={run} i={i} selected={sel?.kind === 'offer' && sel.i === i} onTap={() => (sel?.kind === 'offer' && sel.i === i ? close() : open({ kind: 'offer', i }))} />
          ))}
        </div>
      </section>
      <section className="counter rd-counter" aria-label="Spend">
        <button className="btn rd-grow" disabled={run.crew >= MAX_CREW || run.gold < STUDY_COST} onClick={() => say(send({ type: 'study' }))} aria-label={run.crew >= MAX_CREW ? 'Your crew is full size' : `Grow your crew to ${run.crew + 1}: ${STUDY_COST} gold, ${run.xp} of ${XP_TO_NEXT[run.crew]} done`}>
          <span>{run.crew >= MAX_CREW ? 'Full crew of 6' : `Grow crew to ${run.crew + 1}`}</span>
          {run.crew < MAX_CREW && (
            <>
              <Gold n={STUDY_COST} />
              <i style={{ width: `${(100 * run.xp) / XP_TO_NEXT[run.crew]!}%` }} />
            </>
          )}
        </button>
        <button className="btn reroll" disabled={run.gold < cost} onClick={() => (send({ type: 'reroll' }), sel?.kind === 'offer' && close(), say(null))}>
          <span>Reroll</span>
          {cost === 0 ? <span className="free">free</span> : <Gold n={cost} />}
        </button>
      </section>

      <BottomBar note={note ? <span>{note}</span> : null} sheet={sheet}>
        <button className="btn primary wide" disabled={!!problem} onClick={() => say(send({ type: 'fight' }))}>
          {problem ?? `Fight ${r.name}`}
        </button>
      </BottomBar>
      {levelled && <LevelUp charId={levelled} onClose={() => setLevelled(null)} />}
    </main>
  );
}

function OfferTag({ run, i, selected, onTap }: { run: RoundsRun; i: number; selected: boolean; onTap: () => void }) {
  const o = run.offers[i];
  if (!o)
    return (
      <div className="store-spot sold" role="img" aria-label="Hired">
        <span className="store-fig" />
        <span className="tag tag-sold">Hired</span>
      </div>
    );
  const def = CHARACTERS[o.charId]!;
  const mine = owned(run, o.charId);
  const next = mine ? toNext(mine.copies) : null;
  const wanted = run.targets.includes(o.charId);
  const star = run.build && BUILDS[run.build]!.star === o.charId;
  const tier = lights(run, o.charId);
  const crest = artUrl('crests', def.pack);
  const problem = buyProblem(run, i);
  const meta = problem === 'No room: sell someone first.' ? 'No room' : mine ? (next === 1 ? `Level ${levelOf(mine.copies) + 1} now!` : `${next! - 1} more to Lv ${levelOf(mine.copies) + 1}`) : def.role;
  return (
    <button
      className="store-spot"
      data-selected={selected || undefined}
      data-owned={!!mine || undefined}
      data-poor={run.gold < o.cost || undefined}
      data-blocked={meta === 'No room' || undefined}
      data-wanted={wanted || undefined}
      data-cost={o.cost}
      aria-pressed={selected}
      aria-label={`${def.name}${star ? ', your star' : wanted ? ', wanted' : ''}, ${meta}, ${o.cost} gold${tier ? `. Makes ${tier.need} from their faction` : ''}`}
      onClick={onTap}
    >
      <span className="store-fig">
        <Figure id={o.charId} />
        <span className="plate" aria-hidden />
      </span>
      {crest && def.pack !== 'core' && (
        <span className="store-crest" data-lights={!!tier || undefined} aria-hidden>
          <img src={crest} alt="" draggable={false} />
          {tier && <b>{tier.need}</b>}
        </span>
      )}
      {wanted && (
        <span className="store-star" aria-hidden>
          ★
        </span>
      )}
      <span className="tag">
        <span className="tag-name">{def.name}</span>
        <span className="tag-meta">{meta}</span>
        <span className="tag-price">
          <Gold n={o.cost} />
        </span>
      </span>
    </button>
  );
}
