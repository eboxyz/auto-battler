/** The crew on the street for the rounds mode: field, reserve and bag, with the star standing out. */
import type { CSSProperties } from 'react';
import { CHARACTERS } from '../../game/content/characters';
import { at, fieldLimit, levelOf, moveProblem, onField, sizeOf, starOf, toNext } from '../../game/rounds/rounds';
import { ZONE_SIZE, type Fighter, type RoundsRun, type Slot, type Zone } from '../../game/rounds/types';
import { ItemIcon } from '../run/common';
import { Figure } from '../run/street';

export type Mode = { kind: 'move'; charId: string } | { kind: 'give'; bag: number } | null;

export function Crew({ run, mode, selected, flash, wantBag, onSpot, onBag }: { run: RoundsRun; mode: Mode; selected: string | null; flash: { id: string; n: number } | null; wantBag: boolean; onSpot: (s: Slot, f: Fighter | undefined) => void; onBag: () => void }) {
  const star = starOf(run);
  const mover = mode?.kind === 'move' ? run.fighters.find((f) => f.charId === mode.charId) : undefined;
  const limit = fieldLimit(run);
  const room = onField(run).length < limit;
  const spot = (zone: Zone, i: number) => {
    const slot = { zone, i };
    const f = at(run, slot);
    const target = mover ? (f === mover ? undefined : !moveProblem(run, mover.slot, slot)) : mode?.kind === 'give' ? !!f : undefined;
    const where = zone === 'reserve' ? 'reserve seat' : `${zone} row spot`;
    if (!f)
      return (
        <button key={i} className="spot" data-zone={zone} data-filled="false" data-room={(room && zone !== 'reserve' && target === undefined) || undefined} data-target={target === undefined ? undefined : String(target)} aria-label={`Empty ${where}${target ? ', move here' : ''}`} onClick={() => onSpot(slot, undefined)}>
          <span className="spot-fig">{target ? <span className="spot-hint">Move here</span> : <span className="spot-plus" aria-hidden>+</span>}</span>
          <span className="plate" aria-hidden />
        </button>
      );
    const lv = levelOf(f.copies);
    const lit = flash?.id === f.charId;
    const isStar = star === f && zone !== 'reserve' && f.items.length > 0;
    const next = toNext(f.copies);
    return (
      <button
        key={i}
        className="spot"
        data-zone={zone}
        data-filled="true"
        data-star={isStar || undefined}
        data-selected={selected === f.charId || undefined}
        data-target={target === undefined ? undefined : String(target)}
        aria-pressed={selected === f.charId}
        aria-label={`${CHARACTERS[f.charId]!.name}, level ${lv}${next ? `, ${next} more to level ${lv + 1}` : ''}${isStar ? ', your star' : ''}, ${f.items.length} ${f.items.length === 1 ? 'item' : 'items'}`}
        onClick={() => onSpot(slot, f)}
      >
        <span className="spot-fig" key={lit ? `hop${flash!.n}` : 'fig'} data-hop={lit || undefined}>
          <span className="rd-scale" style={{ '--size': zone === 'reserve' ? 1 : Math.min(1.4, 1 + (sizeOf(f) - 1) * 0.55) } as CSSProperties}>
            <Figure id={f.charId} />
          </span>
          <span className="fig-level" data-level={lv} aria-hidden>
            Lv{lv}
          </span>
        </span>
        <span className="plate" aria-hidden />
        {f.items.length > 0 && (
          <span className="rd-items" aria-hidden>
            {f.items.map((id, k) => (
              <ItemIcon key={k} id={id} />
            ))}
          </span>
        )}
        {isStar && (
          <span className="rd-crown" aria-hidden>
            ★ Star
          </span>
        )}
        {lit && <span className="flash" key={`flash${flash!.n}`} aria-hidden />}
      </button>
    );
  };
  const row = (zone: Zone) => Array.from({ length: ZONE_SIZE[zone] }, (_, i) => spot(zone, i));
  return (
    <section className="crew rd-crew" aria-label="Your crew">
      <div className="crew-floor">
        <span className="crew-count" data-room={room || undefined}>
          <b>
            {onField(run).length}/{limit}
          </b>{' '}
          fighting
        </span>
        {(['front', 'back'] as const).map((zone) => (
          <div key={zone} className="crew-row" role="group" aria-label={`${zone === 'front' ? 'Front' : 'Back'} row`}>
            <span className="crew-row-label" aria-hidden>
              {zone}
            </span>
            {row(zone)}
          </div>
        ))}
      </div>
      <div className="crew-dock">
        <div className="bench" role="group" aria-label="Reserve">
          <span className="dock-label" aria-hidden>
            Reserve
          </span>
          <div className="bench-seats">{row('reserve')}</div>
        </div>
        <button className="bag-cell" data-want={wantBag || undefined} onClick={onBag} aria-label={wantBag ? 'Pick a free item' : `Bag, ${run.bag.length} ${run.bag.length === 1 ? 'item' : 'items'}`}>
          <span className="dock-label" aria-hidden>
            Bag <b>{run.bag.length}</b>
          </span>
          <span className="bag-icons" aria-hidden>
            {wantBag ? <span className="rd-pickone">Pick one</span> : run.bag.length ? run.bag.slice(0, 3).map((id, i) => <ItemIcon key={i} id={id} />) : <span className="bag-empty">Empty</span>}
          </span>
          {flash?.id === 'bag' && <span className="flash" key={flash.n} aria-hidden />}
        </button>
      </div>
    </section>
  );
}

/** Figures in a line with a caption each: a build, a faction or the rivals. */
export function Line({ list }: { list: { id: string; note: string; state?: 'field' | 'reserve' | 'missing'; star?: boolean }[] }) {
  return (
    <ul className="lineup">
      {list.map((x, i) => (
        <li key={`${x.id}${i}`} data-state={x.state ?? 'field'} data-star={x.star || undefined}>
          <span className="lineup-fig">
            <Figure id={x.id} />
          </span>
          <b>{CHARACTERS[x.id]!.name}</b>
          <small>{x.note}</small>
        </li>
      ))}
    </ul>
  );
}
