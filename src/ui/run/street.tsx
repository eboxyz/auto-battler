/**
 * The "one street" look (docs/ui-direction-for-codex.md): a sign-plate header, fighters standing on
 * floor plates as pixel sprites (or portrait standees until a sprite exists), paper tags and cards.
 * Screens opt in with the `street` class; styles live in street.css.
 */
import { useState } from 'react';
import { CHARACTERS } from '../../game/content/characters';
import { PACKS } from '../../game/content/packs';
import { currentFloor } from '../../game/run/endless';
import type { RunState } from '../../game/run/types';
import { artUrl } from '../art';
import { Portrait } from '../components/Portrait';
import { RulesList, ruleCount, useGoldPulse } from './common';
import './street.css';

const DISTRICT: Record<string, string> = {
  wanhua: 'Wanhua',
  ximending: 'Ximending',
  zhongshan: 'Zhongshan',
  east: 'East District',
  xinyi: 'Xinyi',
  xindian: 'Xindian',
};

/** Where the run is right now: a market's pack district, else the chapter's (Wanhua by day; Zhongshan by night from chapter 2, endless included). */
export function runPlace(run: RunState): { area: string; name: string; night: boolean } {
  const market = run.shop?.market;
  const area = (market && PACKS[market].area) || (run.chapter === 1 ? 'wanhua' : 'zhongshan');
  return { area, name: DISTRICT[area] ?? area, night: run.chapter >= 2 };
}

/** "Ch 1" in the campaign; endless runs count floors instead ("Floor 12"). */
export const progressLabel = (run: RunState) => (run.endless ? `Floor ${currentFloor(run)}` : `Ch ${run.chapter}`);

/** The illustrated district banner for a place, or null when it hasn't been made. */
export function placeArt(run: RunState): string | null {
  const { area, night } = runPlace(run);
  return artUrl('areas', `${area}_${night ? 'night' : 'day'}`);
}

/** Sign-plate header: place and step (or `tag`), the title, house rules and the gold counter. */
export function StreetHeader({ run, title, tag }: { run: RunState; title: string; tag?: string }) {
  const [open, setOpen] = useState(false);
  const pulse = useGoldPulse(run.gold);
  const count = ruleCount(run);
  const { name } = runPlace(run);
  return (
    <header className="st-head">
      <div className="st-head-row">
        <div className="st-where">
          <span className="st-tag">
            <span className="st-tag-text">{tag ?? `${progressLabel(run)} · ${name}`}</span>
            <span className="st-pips" role="img" aria-label={`Step ${run.step + 1} of 5`}>
              {[0, 1, 2, 3, 4].map((k) => (
                <i key={k} data-on={k <= run.step || undefined} data-now={k === run.step || undefined} />
              ))}
            </span>
          </span>
          <h1 className="st-title" data-long={title.length > 15 || undefined}>
            {title}
          </h1>
        </div>
        <button className="st-rules" aria-expanded={open} onClick={() => setOpen(!open)} aria-label={`House rules, ${count}`}>
          Rules <b>{count}</b>
        </button>
        <span className="st-gold" key={pulse} data-pulse={pulse > 0 || undefined} role="img" aria-label={`${run.gold} gold`}>
          <small aria-hidden>Gold</small>
          <b aria-hidden>{run.gold}</b>
        </span>
      </div>
      {open && <RulesList run={run} className="st-rules-panel" />}
    </header>
  );
}

/** A fighter as they stand on the street: their pixel sprite at native scale, or a portrait standee. */
export function Figure({ id }: { id: string }) {
  const sprite = artUrl('sprites', id);
  if (sprite) return <img className="fig-sprite" src={sprite} alt="" draggable={false} />;
  return <Portrait id={id} className="fig-standee" />;
}

export const charName = (id: string) => CHARACTERS[id]!.name;
