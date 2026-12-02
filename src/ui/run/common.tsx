/** Pieces shared by the run screens: the top bar, gold, the bottom action bar, sheets and labels. */
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { ENCOUNTERS } from '../../game/content/encounters';
import { ITEMS, itemPrice } from '../../game/content/items';
import { LEADERS } from '../../game/content/leaders';
import { TEAM_MODS } from '../../game/content/modifiers';
import { PACKS } from '../../game/content/packs';
import { currentFloor } from '../../game/run/endless';
import type { MapNode, RunState } from '../../game/run/types';
import { artUrl } from '../art';
import { GiveUpRun } from './profileUi';

export const KIND_LABEL: Record<MapNode['kind'], string> = {
  opening: 'Fight',
  fight: 'Fight',
  event: 'Event',
  elite: 'Elite',
  market: 'Market',
  boss: 'Boss',
};

export function nodeTitle(n: MapNode): string {
  if (n.encounter) return ENCOUNTERS[n.encounter]!.name;
  if (n.kind === 'market') return `${n.pack ? PACKS[n.pack].name.split(' ')[0] : ''} street market`;
  return 'Something is happening';
}

export function Gold({ n, label }: { n: number; label?: string }) {
  return (
    <span className="gold" aria-label={`${n} gold${label ? ` ${label}` : ''}`}>
      <i aria-hidden />
      {n}
    </span>
  );
}

/** A key that changes whenever gold changes, so the total can replay a brief pulse. */
export function useGoldPulse(gold: number): number {
  const [pulse, setPulse] = useState(0);
  const prev = useRef(gold);
  useEffect(() => {
    if (prev.current === gold) return;
    prev.current = gold;
    setPulse((p) => p + 1);
  }, [gold]);
  return pulse;
}

export const ruleCount = (run: RunState) => run.mods.length + (run.pending ? 1 : 0);

/** The leader perk, house rules and anything lined up, plus the give-up control. */
export function RulesList({ run, className }: { run: RunState; className: string }) {
  const leader = LEADERS[run.leader]!;
  return (
    <ul className={className}>
      <li>
        <b>{leader.perk.name}</b> {leader.perk.text}.
      </li>
      {run.mods.map((id) => (
        <li key={id}>
          <b>{TEAM_MODS[id]!.name}</b> {TEAM_MODS[id]!.text}.
        </li>
      ))}
      {run.pending && (
        <li className="hud-pending">
          <b>Lined up</b> {run.pending.label}.
        </li>
      )}
      <li>
        <GiveUpRun />
      </li>
    </ul>
  );
}

/** Chapter, step and gold, with the run's house rules a tap away. The gold total pulses when it changes. */
export function Hud({ run, title }: { run: RunState; title: string }) {
  const [open, setOpen] = useState(false);
  const pulse = useGoldPulse(run.gold);
  const count = ruleCount(run);
  return (
    <header className="hud">
      <div className="hud-row">
        <div className="hud-where">
          <small>
            {run.endless ? `Floor ${currentFloor(run)}` : `Chapter ${run.chapter}`} · Step {run.step + 1} of 5
          </small>
          <strong>{title}</strong>
        </div>
        <button className="hud-rules" aria-expanded={open} onClick={() => setOpen(!open)} aria-label={`House rules, ${count}`}>
          Rules <span className="hud-count">{count}</span>
        </button>
        <span className="hud-gold" key={pulse} data-pulse={pulse > 0 || undefined}>
          <Gold n={run.gold} />
        </span>
      </div>
      {open && <RulesList run={run} className="hud-panel" />}
    </header>
  );
}

/**
 * The bottom of every run screen, in thumb reach. Normally it holds the screen's primary action;
 * while a sheet is open it holds the sheet instead, whose own action area replaces the default.
 * `note` is short feedback shown just above, announced to screen readers.
 */
export function BottomBar({ children, note, sheet }: { children?: ReactNode; note?: ReactNode; sheet?: ReactNode }) {
  return (
    <div className="bottom-bar" data-sheet={sheet ? true : undefined}>
      <div className="bottom-note" role="status" aria-live="polite">
        {note || null}
      </div>
      {sheet || <div className="bottom-actions">{children}</div>}
    </div>
  );
}

/**
 * Details docked above the action bar, drawn as a card: a title, a scrolling body, then the action
 * row with Close first (in thumb reach) and the sheet's own actions after it.
 */
export function Sheet({ label, head, onClose, actions, children }: { label: string; head: ReactNode; onClose: () => void; actions?: ReactNode; children?: ReactNode }) {
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') onClose();
  };
  return (
    <div className="sheet-wrap" onKeyDown={onKey}>
      <section className="sheet" aria-label={label}>
        <header className="sheet-head">
          <div className="sheet-title">{head}</div>
        </header>
        {children && <div className="sheet-body">{children}</div>}
      </section>
      <div className="bottom-actions sheet-actions">
        <button className="btn sheet-close" onClick={onClose} aria-label={`Close ${label}`}>
          Close
        </button>
        {actions}
      </div>
    </div>
  );
}

export function ItemIcon({ id, className = '' }: { id: string; className?: string }) {
  const icon = artUrl('items', id);
  if (icon) return <img className={`item-icon ${className}`} src={icon} alt="" draggable={false} />;
  return (
    <span className={`item-icon fallback ${className}`} aria-hidden>
      {ITEMS[id]!.name[0]}
    </span>
  );
}

export function ItemName({ id }: { id: string }) {
  const d = ITEMS[id]!;
  return (
    <span className="item-name" data-special={!!d.special}>
      <ItemIcon id={id} />
      {d.name}
    </span>
  );
}

export const itemLine = (id: string) => `${ITEMS[id]!.text}.`;
export const itemCost = (id: string) => itemPrice(ITEMS[id]!);
