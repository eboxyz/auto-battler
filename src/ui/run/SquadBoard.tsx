/**
 * The squad board shared by the shop and battle prep: front and back rows of three, then the two
 * reserve slots and the bag on one line. Tapping a tile opens its sheet above the action bar.
 * Moving and equipping are explicit modes with highlighted targets and a Cancel, so a stray tap
 * never rearranges the squad.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { CHARACTERS } from '../../game/content/characters';
import { describeSkill, skillTiming } from '../../game/content/describe';
import { ITEMS, itemResale } from '../../game/content/items';
import { copiesToNext, levelOf, moveProblem, owned, resale } from '../../game/run/squad';
import { MAX_DEPLOYED, ZONE_SIZE, type Recruit, type RunState, type Slot, type Zone } from '../../game/run/types';
import { Portrait } from '../components/Portrait';
import { Gold, ItemIcon, ItemName, Sheet, itemLine } from './common';
import { BonusSheet, PlanSheet, TargetStar } from './Plans';
import { Figure } from './street';
import type { Dispatch } from './RunApp';

/** What the open sheet shows. `bag.for` opens the bag to give an item to one recruit. */
export type Sel = { kind: 'recruit'; charId: string } | { kind: 'bag'; for?: string } | { kind: 'offer'; i: number } | { kind: 'rival'; i: number } | { kind: 'bonus'; id: string } | { kind: 'plan' } | null;
export type Mode = { kind: 'move'; charId: string } | { kind: 'equip'; bag: number } | null;
export interface Note {
  text: string;
  tone?: 'ok' | 'warn';
  /** An optional shortcut, e.g. "Move" after a recruit lands in reserve. */
  action?: { label: string; run: () => void };
}

const sameSel = (a: Sel, b: Sel) => JSON.stringify(a) === JSON.stringify(b);
const FLASH_MS = 1600;

/** Selection, move/equip mode, feedback and focus for a screen with the squad board. */
export function useBoard(run: RunState, dispatch: Dispatch) {
  const [sel, setSel] = useState<Sel>(null);
  const [mode, setMode] = useState<Mode>(null);
  const [note, setNote] = useState<Note | null>(null);
  const [flash, setFlash] = useState<{ id: string; n: number } | null>(null);
  const opener = useRef<HTMLElement | null>(null);
  const refocus = useRef(false);

  useEffect(() => {
    if (!flash) return;
    const t = setTimeout(() => setFlash(null), FLASH_MS);
    return () => clearTimeout(t);
  }, [flash]);

  // Closing a sheet or mode returns focus to the control that opened it.
  useEffect(() => {
    if (sel || mode || !refocus.current) return;
    refocus.current = false;
    if (opener.current?.isConnected) opener.current.focus({ preventScroll: true });
  }, [sel, mode]);

  const open = (s: Sel) => {
    opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setMode(null);
    setNote(null);
    setSel(s);
  };
  const close = () => {
    refocus.current = true;
    setMode(null);
    setSel(null);
  };
  return {
    run,
    dispatch,
    sel,
    mode,
    note,
    flash,
    open,
    close,
    toggle: (s: Sel) => (sameSel(sel, s) ? close() : open(s)),
    start: (m: Mode) => {
      setSel(null);
      setNote(null);
      setMode(m);
    },
    say: (text: string | null, tone?: Note['tone'], action?: Note['action']) => setNote(text ? { text, tone, action } : null),
    /** Briefly marks a recruit's tile (by character id) or the bag ('bag'). */
    mark: (id: string) => setFlash({ id, n: Date.now() }),
  };
}
export type Board = ReturnType<typeof useBoard>;

/** Your front row stands nearer the top, toward where rivals stand in prep and battle. */
const ROWS: { zone: Zone; label: string }[] = [
  { zone: 'front', label: 'Front' },
  { zone: 'back', label: 'Back' },
];

/**
 * The crew on the street: front and back rows of three floor plates, then the reserve bench and
 * the bag. `upgrade` lights the fighter an inspected copy offer would level up.
 */
export function SquadBoard({ b, upgrade, room }: { b: Board; upgrade?: string; room?: boolean }) {
  const { run, mode } = b;
  const mover = mode?.kind === 'move' ? owned(run, mode.charId) : undefined;

  const tap = (slot: Slot, r: Recruit | undefined) => {
    if (mover) {
      if (r === mover) return b.close();
      const err = b.dispatch({ type: 'move', from: mover.slot, to: slot });
      if (err) return b.say(err, 'warn');
      b.close();
      b.mark(mover.charId);
      return;
    }
    if (mode?.kind === 'equip') {
      if (!r) return b.say('Tap a recruit to give it to.', 'warn');
      const item = run.bag[mode.bag]!;
      const err = b.dispatch({ type: 'equip', bag: mode.bag, charId: r.charId });
      if (err) return b.say(err, 'warn');
      b.close();
      b.mark(r.charId);
      b.say(`${CHARACTERS[r.charId]!.name} now carries ${ITEMS[item]!.name}.`, 'ok');
      return;
    }
    if (r) b.toggle({ kind: 'recruit', charId: r.charId });
    else if (b.sel) b.close();
  };

  const spot = (zone: Zone, i: number) => {
    const slot = { zone, i };
    const r = run.recruits.find((x) => x.slot.zone === zone && x.slot.i === i);
    let target: boolean | undefined;
    if (mover) target = r === mover ? undefined : !moveProblem(run, mover.slot, slot);
    else if (mode?.kind === 'equip') target = !!r;
    return <Spot key={`${zone}${i}`} b={b} slot={slot} r={r} target={target} upgrade={!!r && r.charId === upgrade} room={!!room && !r && zone !== 'reserve'} onTap={() => tap(slot, r)} />;
  };
  const range = (zone: Zone) => Array.from({ length: ZONE_SIZE[zone] }, (_, i) => spot(zone, i));
  const fighting = run.recruits.length - run.recruits.filter((r) => r.slot.zone === 'reserve').length;
  const benched = run.recruits.filter((r) => r.slot.zone === 'reserve').length;

  return (
    <section className="crew" data-mode={mode?.kind} aria-label="Your crew">
      <div className="crew-floor">
        <span className="crew-count" data-room={room || undefined}>
          <b>
            {fighting}/{MAX_DEPLOYED}
          </b>{' '}
          fighting
        </span>
        {ROWS.map(({ zone, label }) => (
          <div key={zone} className="crew-row" role="group" aria-label={`${label} row`}>
            <span className="crew-row-label" aria-hidden>
              {label}
            </span>
            {range(zone)}
          </div>
        ))}
      </div>
      <div className="crew-dock">
        <div className="bench" role="group" aria-label={`Reserve, ${benched} of ${ZONE_SIZE.reserve}`}>
          <span className="dock-label" aria-hidden>
            Reserve <b>{benched}/{ZONE_SIZE.reserve}</b>
          </span>
          <div className="bench-seats">{range('reserve')}</div>
        </div>
        <BagCell b={b} />
      </div>
    </section>
  );
}

/** `room`: an empty fighting spot while a new recruit is on offer, lit as a nudge to hire. */
function Spot({ b, slot, r, target, upgrade, room, onTap }: { b: Board; slot: Slot; r: Recruit | undefined; target: boolean | undefined; upgrade: boolean; room: boolean; onTap: () => void }) {
  const { run, sel, mode, flash } = b;
  const where = slot.zone === 'reserve' ? 'reserve seat' : `${slot.zone} row spot`;
  if (!r) {
    return (
      <button className="spot" data-zone={slot.zone} data-filled="false" data-room={(room && target === undefined) || undefined} data-target={target === undefined ? undefined : String(target)} aria-label={`Empty ${where}${target ? ', move here' : ''}`} onClick={onTap}>
        <span className="spot-fig">{target ? <span className="spot-hint">Move here</span> : <span className="spot-plus" aria-hidden>+</span>}</span>
        <span className="plate" aria-hidden />
      </button>
    );
  }
  const def = CHARACTERS[r.charId]!;
  const lv = levelOf(r.copies);
  const selected = (sel?.kind === 'recruit' && sel.charId === r.charId) || (mode?.kind === 'move' && mode.charId === r.charId);
  const out = r.charId === run.pending?.sitOut;
  const hint = !target ? '' : mode?.kind === 'move' ? ', swap here' : ', give it here';
  const flashing = flash?.id === r.charId;
  return (
    <button
      className="spot"
      data-zone={slot.zone}
      data-filled="true"
      data-selected={selected || undefined}
      data-target={target === undefined ? undefined : String(target)}
      data-out={out || undefined}
      data-upgrade={upgrade || undefined}
      aria-pressed={selected}
      aria-label={`${def.name}, level ${lv}${r.item ? `, carries ${ITEMS[r.item]!.name}` : ''}${out ? ', sits out the next fight' : ''}${upgrade ? ', gets this copy' : ''}${hint}`}
      onClick={onTap}
    >
      <span className="spot-fig" key={flashing ? `hop${flash!.n}` : 'fig'} data-hop={flashing || undefined}>
        <Figure id={r.charId} />
        <span className="fig-level" data-level={lv} aria-hidden>
          Lv{lv}
        </span>
      </span>
      <span className="plate" aria-hidden />
      {r.item && <ItemIcon id={r.item} className="fig-item" />}
      {out && <span className="fig-tag">Sits out</span>}
      {flashing && <span className="flash" key={`flash${flash!.n}`} aria-hidden />}
    </button>
  );
}

function BagCell({ b }: { b: Board }) {
  const { run, sel, flash } = b;
  const n = run.bag.length;
  const open = sel?.kind === 'bag';
  return (
    <button className="bag-cell" data-filled={n > 0} data-selected={open || undefined} aria-pressed={open} aria-label={`Bag, ${n ? `${n} ${n === 1 ? 'item' : 'items'}` : 'empty'}`} onClick={() => b.toggle({ kind: 'bag' })}>
      <span className="dock-label" aria-hidden>
        Bag <b>{n}</b>
      </span>
      <span className="bag-icons" aria-hidden>
        {n ? run.bag.slice(0, 3).map((id, i) => <ItemIcon key={i} id={id} />) : <span className="bag-empty">Empty</span>}
      </span>
      {flash?.id === 'bag' && <span className="flash" key={flash.n} aria-hidden />}
    </button>
  );
}

/** The feedback line above the action bar, with its optional shortcut. */
export function NoteLine({ note }: { note: Note }) {
  return (
    <>
      <span data-tone={note.tone}>{note.text}</span>
      {note.action && (
        <button className="btn small" onClick={note.action.run}>
          {note.action.label}
        </button>
      )}
    </>
  );
}

/** The board's own sheet (a recruit, the bag) or mode bar, or null so the screen can show its own. */
export function boardSheet(b: Board, shop: boolean): ReactNode | null {
  if (b.mode) return <ModeBar b={b} />;
  if (b.sel?.kind === 'recruit') return <CrewSheet key={b.sel.charId} b={b} charId={b.sel.charId} shop={shop} />;
  if (b.sel?.kind === 'bonus') return <BonusSheet key={b.sel.id} b={b} id={b.sel.id} />;
  if (b.sel?.kind === 'plan') return <PlanSheet b={b} />;
  if (b.sel?.kind === 'bag') return <BagSheet key={b.sel.for ?? ''} b={b} shop={shop} forId={b.sel.for} />;
  return null;
}

function ModeBar({ b }: { b: Board }) {
  const { run, mode } = b;
  let text: string | null = null;
  if (mode?.kind === 'move') {
    const r = owned(run, mode.charId);
    if (r) text = `Moving ${CHARACTERS[r.charId]!.name}: tap a lit spot.`;
  } else if (mode?.kind === 'equip') {
    const id = run.bag[mode.bag];
    if (id) text = `Giving ${ITEMS[id]!.name}: tap a recruit.`;
  }
  return (
    <div className="mode-bar" role="group" aria-label="Choose a slot">
      <p>{text ?? 'Pick a target.'}</p>
      <button className="btn" onClick={b.close}>
        Cancel
      </button>
    </div>
  );
}

/** A sell button that asks for a second tap, since selling can't be undone. */
function SellButton({ gold, onSell }: { gold: number; onSell: () => void }) {
  const [sure, setSure] = useState(false);
  useEffect(() => {
    if (!sure) return;
    const t = setTimeout(() => setSure(false), 4000);
    return () => clearTimeout(t);
  }, [sure]);
  return (
    <button className="btn" data-confirm={sure || undefined} onClick={() => (sure ? onSell() : setSure(true))}>
      {sure ? 'Tap again to sell' : 'Sell'} <Gold n={gold} />
    </button>
  );
}

export function skillText(charId: string, level: number) {
  const def = CHARACTERS[charId]!;
  return (
    <>
      <b>{def.skill.name}</b> {describeSkill(def.skill, level as 1 | 2 | 3).join(' ')} {skillTiming(def.skill)}.{def.onStart && ` ${def.onStart.text}.`}
      {def.onHelperDown && ` ${def.onHelperDown.text}.`}
    </>
  );
}

function CrewSheet({ b, charId, shop }: { b: Board; charId: string; shop: boolean }) {
  const { run } = b;
  const r = owned(run, charId);
  if (!r) return null;
  const def = CHARACTERS[charId]!;
  const lv = levelOf(r.copies);
  const toNext = copiesToNext(r.copies);
  const where = r.slot.zone === 'reserve' ? 'in reserve' : `${r.slot.zone} row`;
  const progress = r.dropIn ? 'Drop-In: no more copies, so this is their level for the run.' : toNext === null ? 'Max level.' : `${toNext} more ${toNext === 1 ? 'copy' : 'copies'} to Lv ${lv + 1}.`;

  const unequip = () => {
    const item = r.item!;
    const err = b.dispatch({ type: 'unequip', charId });
    if (err) return b.say(err, 'warn');
    b.mark('bag');
    b.say(`${ITEMS[item]!.name} went to your bag.`, 'ok');
  };
  const sell = () => {
    const gold = resale(r);
    const err = b.dispatch({ type: 'sell', charId });
    if (err) return b.say(err, 'warn');
    b.close();
    if (r.item) b.mark('bag');
    b.say(`Sold ${def.name} for ${gold} gold.${r.item ? ` ${ITEMS[r.item]!.name} went to your bag.` : ''}`, 'ok');
  };

  return (
    <Sheet
      label={def.name}
      onClose={b.close}
      head={
        <>
          <Portrait id={charId} className="sheet-portrait" />
          <span>
            <strong>{def.name}</strong>
            <small>
              Lv {lv} {def.role.toLowerCase()} · {where}
            </small>
          </span>
          {shop && <TargetStar b={b} charId={charId} />}
        </>
      }
      actions={
        <>
          <button className="btn" onClick={() => b.start({ kind: 'move', charId })}>
            Move
          </button>
          {r.item ? (
            <button className="btn" onClick={unequip}>
              Unequip
            </button>
          ) : (
            run.bag.length > 0 && (
              <button className="btn" onClick={() => b.open({ kind: 'bag', for: charId })}>
                Give item
              </button>
            )
          )}
          {shop && <SellButton gold={resale(r)} onSell={sell} />}
        </>
      }
    >
      <p className="sheet-text">{skillText(charId, lv)}</p>
      <p className="sheet-text muted">{progress}</p>
      <p className="sheet-text">
        {r.item ? (
          <>
            <ItemName id={r.item} /> {itemLine(r.item)}
          </>
        ) : (
          <span className="muted">No item{run.bag.length ? '.' : ', and the bag is empty.'}</span>
        )}
      </p>
    </Sheet>
  );
}

function BagSheet({ b, shop, forId }: { b: Board; shop: boolean; forId?: string }) {
  const { run } = b;
  const target = forId ? owned(run, forId) : undefined;
  const who = target ? CHARACTERS[target.charId]!.name : null;
  const n = run.bag.length;

  const give = (i: number) => {
    if (!target) return b.start({ kind: 'equip', bag: i });
    const item = run.bag[i]!;
    const err = b.dispatch({ type: 'equip', bag: i, charId: target.charId });
    if (err) return b.say(err, 'warn');
    b.close();
    b.mark(target.charId);
    b.say(`${who} now carries ${ITEMS[item]!.name}.`, 'ok');
  };
  const sell = (i: number) => {
    const id = run.bag[i]!;
    const err = b.dispatch({ type: 'sell_item', bag: i });
    if (err) return b.say(err, 'warn');
    b.say(`Sold ${ITEMS[id]!.name} for ${itemResale(ITEMS[id]!)} gold.`, 'ok');
  };

  return (
    <Sheet
      label="Bag"
      onClose={b.close}
      head={
        <span>
          <strong>{who ? `An item for ${who}` : 'Bag'}</strong>
          <small>{n ? `${n} spare ${n === 1 ? 'item' : 'items'}` : 'Spare items wait here'}</small>
        </span>
      }
    >
      {n === 0 ? (
        <p className="sheet-text muted">No spare items. Items you buy or unequip wait here.</p>
      ) : (
        <ul className="bag-list">
          {run.bag.map((id, i) => (
            <li key={`${id}-${i}`}>
              <p className="sheet-text">
                <ItemName id={id} /> {itemLine(id)}
              </p>
              <div className="bag-actions">
                <button className="btn" onClick={() => give(i)}>
                  {who ? `Give to ${who}` : 'Equip'}
                </button>
                {shop && <SellButton gold={itemResale(ITEMS[id]!)} onSell={() => sell(i)} />}
              </div>
            </li>
          ))}
        </ul>
      )}
    </Sheet>
  );
}
