/** The rounds shop's cards: a recruit or fighter, the bag, free items, builds, bonuses and the next rivals. */
import type { ReactNode } from 'react';
import { CHARACTERS } from '../../game/content/characters';
import { describeSkill, skillTiming } from '../../game/content/describe';
import { PACKS, packMembers } from '../../game/content/packs';
import { BASICS, BUILDS, buildsFor, combine, COSTS, GROWTH, isBasic, LEVEL_3, ROUNDS_ITEMS } from '../../game/rounds/content';
import { buyProblem, factions, giveResult, levelOf, onField, owned, resale, rival, skillOf, toNext, type Action } from '../../game/rounds/rounds';
import { ITEM_SLOTS, type Fighter, type RoundsRun } from '../../game/rounds/types';
import { grownText, roundsBonuses, wantedItems } from '../../game/rounds/view';
import type { Level, SkillDef } from '../../game/content/types';
import { BonusIcon } from '../components/BonusChips';
import { Portrait } from '../components/Portrait';
import { Gold, ItemIcon, Sheet } from '../run/common';
import { Line } from './board';

export interface ShopCtx {
  run: RoundsRun;
  /** Applies an action; returns the reason if it was refused. */
  send: (a: Action) => string | null;
  close: () => void;
  say: (text: string | null) => void;
}
const name = (id: string) => CHARACTERS[id]!.name;

function SkillText({ skill, level, lead }: { skill: SkillDef; level: Level; lead?: string }) {
  return (
    <p className="sheet-text" data-lead={lead ? true : undefined}>
      {lead && <em>{lead} </em>}
      <b>{skill.name}</b> {describeSkill(skill, level).join(' ')} {skillTiming(skill)}.
    </p>
  );
}

/** What someone does now, how they grow, and what level 3 turns them into. */
function Kit({ charId, copies }: { charId: string; copies: number }) {
  const lv = levelOf(copies);
  const def = CHARACTERS[charId]!;
  return (
    <>
      <SkillText skill={skillOf({ charId, copies })} level={lv} />
      {def.onStart && <p className="sheet-text">{def.onStart.text}.</p>}
      {def.onHelperDown && <p className="sheet-text">{def.onHelperDown.text}.</p>}
      {GROWTH[charId] && (
        <p className="sheet-text rd-grows">
          <b>Grows.</b> {GROWTH[charId]!.text}.
        </p>
      )}
      {LEVEL_3[charId] && lv < 3 && <SkillText lead="At level 3:" skill={LEVEL_3[charId]!} level={3} />}
    </>
  );
}

function Star({ ctx, charId }: { ctx: ShopCtx; charId: string }) {
  const on = ctx.run.targets.includes(charId);
  return (
    <button className="target-star" aria-pressed={on} aria-label={`${on ? 'Stop looking for' : 'Look for'} ${name(charId)}`} onClick={() => ctx.send({ type: 'target', charId })}>
      <span aria-hidden>{on ? '★' : '☆'}</span>
      <small aria-hidden>{on ? 'Wanted' : 'Want'}</small>
    </button>
  );
}

const Head = ({ id, sub, star }: { id: string; sub: ReactNode; star?: ReactNode }) => (
  <>
    <Portrait id={id} className="sheet-portrait" />
    <span>
      <strong>{name(id)}</strong>
      <small>{sub}</small>
    </span>
    {star}
  </>
);

/** The faction tier fielding this recruit would switch on. */
export function lights(run: RoundsRun, charId: string) {
  const ids = onField(run).map((f) => f.charId);
  if (ids.includes(charId)) return null;
  const f = factions(run).find((x) => x.pack === CHARACTERS[charId]!.pack);
  if (!f) return null;
  const k = f.needs.indexOf(f.count + 1);
  return k >= 0 ? { pack: f.pack, need: f.needs[k]!, text: f.tiers[k]!.text } : null;
}

export function OfferSheet({ ctx, i, onBought }: { ctx: ShopCtx; i: number; onBought: (charId: string, before: Fighter | undefined) => void }) {
  const { run } = ctx;
  const o = run.offers[i];
  if (!o) return null;
  const mine = owned(run, o.charId);
  const problem = buyProblem(run, i);
  const copies = mine?.copies ?? 0;
  const next = mine ? toNext(copies) : null;
  const tier = lights(run, o.charId);
  const def = CHARACTERS[o.charId]!;
  return (
    <Sheet
      label={def.name}
      onClose={ctx.close}
      head={<Head id={o.charId} sub={`${def.role} · ${def.row} row · ${PACKS[def.pack].name}`} star={<Star ctx={ctx} charId={o.charId} />} />}
      actions={
        <button
          className="btn primary wide"
          disabled={!!problem}
          onClick={() => {
            const err = ctx.send({ type: 'buy', offer: i });
            if (err) ctx.say(err);
            else onBought(o.charId, mine);
          }}
        >
          {mine ? 'Buy copy' : 'Recruit'} · <Gold n={o.cost} />
        </button>
      }
    >
      <Kit charId={o.charId} copies={Math.max(1, next === 1 ? copies + 1 : copies)} />
      {mine && next !== null && <p className="sheet-text muted">{next === 1 ? `This copy takes ${def.name} to level ${levelOf(copies) + 1}.` : `After this copy, ${next - 1} more to level ${levelOf(copies) + 1}.`}</p>}
      {tier && (
        <p className="sheet-text sheet-tier">
          Fielding {def.name} makes {tier.need} from the {PACKS[tier.pack].name}. {tier.text}.
        </p>
      )}
      {problem && <p className="sheet-why">{problem}</p>}
    </Sheet>
  );
}

export function FighterSheet({ ctx, f, onMove, onGive, sell }: { ctx: ShopCtx; f: Fighter; onMove: () => void; onGive: () => void; sell: ReactNode }) {
  const lv = levelOf(f.copies);
  const next = toNext(f.copies);
  const grown = grownText(f);
  return (
    <Sheet
      label={name(f.charId)}
      onClose={ctx.close}
      head={<Head id={f.charId} sub={`Level ${lv}${next ? ` · ${next} more to level ${lv + 1}` : ' · top level'} · ${f.slot.zone === 'reserve' ? 'in reserve' : `${f.slot.zone} row`}`} star={<Star ctx={ctx} charId={f.charId} />} />}
      actions={
        <>
          <button className="btn" onClick={onMove}>
            Move
          </button>
          {ctx.run.bag.length > 0 && (
            <button className="btn" onClick={onGive}>
              Give item
            </button>
          )}
          {sell}
        </>
      }
    >
      {grown && (
        <p className="sheet-text sheet-tier">
          <b>Grown so far:</b> {grown}.
        </p>
      )}
      <ul className="rd-worn" aria-label="Items">
        {Array.from({ length: ITEM_SLOTS }, (_, i) => {
          const id = f.items[i];
          return id ? (
            <li key={i}>
              <ItemIcon id={id} />
              <span>
                <b>{ROUNDS_ITEMS[id]!.name}</b> {ROUNDS_ITEMS[id]!.text}.
              </span>
              <button className="btn small" onClick={() => ctx.say(ctx.send({ type: 'take', charId: f.charId, item: i }))} aria-label={`Take ${ROUNDS_ITEMS[id]!.name} back`}>
                Take
              </button>
            </li>
          ) : (
            <li key={i} data-empty>
              Empty item slot
            </li>
          );
        })}
      </ul>
      <Kit charId={f.charId} copies={f.copies} />
    </Sheet>
  );
}

/** What a basic makes with each other basic. */
function Recipes({ id, wanted }: { id: string; wanted: string[] }) {
  return (
    <span className="rd-recipes">
      {BASICS.map((b) => {
        const made = combine(id, b)!;
        return (
          <span key={b} data-wanted={wanted.includes(made) || undefined}>
            + <ItemIcon id={b} /> = <ItemIcon id={made} /> {ROUNDS_ITEMS[made]!.name}
          </span>
        );
      })}
    </span>
  );
}

export function BagSheet({ ctx, forId, onGive }: { ctx: ShopCtx; forId?: string; onGive: (bag: number) => void }) {
  const { run } = ctx;
  const wanted = wantedItems(run);
  return (
    <Sheet
      label="Bag"
      onClose={ctx.close}
      head={
        <span>
          <strong>{forId ? `An item for ${name(forId)}` : 'Bag'}</strong>
          <small>Two basic items on one fighter make something stronger.</small>
        </span>
      }
    >
      {run.bag.length === 0 && <p className="sheet-text muted">No spare items. You get one after every fight.</p>}
      <ul className="bag-list">
        {run.bag.map((id, i) => {
          const r = forId ? giveResult(run, i, forId) : {};
          return (
            <li key={`${id}${i}`}>
              <p className="sheet-text">
                <ItemIcon id={id} /> <b>{ROUNDS_ITEMS[id]!.name}</b> {ROUNDS_ITEMS[id]!.text}.
              </p>
              {isBasic(id) && !r.makes && <Recipes id={id} wanted={wanted} />}
              {r.makes && (
                <p className="sheet-text sheet-tier">
                  Makes <ItemIcon id={r.makes} /> <b>{ROUNDS_ITEMS[r.makes]!.name}</b>: {ROUNDS_ITEMS[r.makes]!.text}.
                </p>
              )}
              <button className="btn" disabled={!!r.problem} onClick={() => onGive(i)}>
                {r.makes ? `Make ${ROUNDS_ITEMS[r.makes]!.name}` : forId ? `Give to ${name(forId)}` : 'Give to someone'}
              </button>
              {r.problem && <p className="sheet-why">{r.problem}</p>}
            </li>
          );
        })}
      </ul>
    </Sheet>
  );
}

/** The free item after each fight, with how the fight went. */
export function LootSheet({ ctx, onPicked }: { ctx: ShopCtx; onPicked: (id: string) => void }) {
  const { run } = ctx;
  const wanted = wantedItems(run);
  const last = run.last;
  return (
    <Sheet
      label="Pick a free item"
      onClose={ctx.close}
      head={
        <span>
          <strong>Pick a free item</strong>
          {last && (
            <small>
              {last.won ? `Won round ${last.round}.` : `Lost round ${last.round}: −${last.lost} health.`} {last.income.map((x) => `${x.label} +${x.gold}`).join(', ')}.
            </small>
          )}
        </span>
      }
    >
      {last && last.grew.length > 0 && <p className="sheet-text sheet-tier">{last.grew.map((g) => `${name(g.charId)} grew${g.stacks > 1 ? ` ${g.stacks} times` : ''}`).join('. ')}.</p>}
      <div className="rd-loot">
        {run.loot!.map((id, i) => (
          <button
            key={id}
            data-wanted={wanted.includes(id) || undefined}
            onClick={() => {
              const err = ctx.send({ type: 'loot', i });
              if (err) ctx.say(err);
              else onPicked(id);
            }}
          >
            <ItemIcon id={id} />
            <span>
              <b>{ROUNDS_ITEMS[id]!.name}</b>
              <small>{ROUNDS_ITEMS[id]!.text}.</small>
            </span>
            {wanted.includes(id) && <em>★ For your build</em>}
          </button>
        ))}
      </div>
    </Sheet>
  );
}

const stateOf = (run: RoundsRun, id: string) => {
  const f = owned(run, id);
  return f ? (f.slot.zone === 'reserve' ? ('reserve' as const) : ('field' as const)) : ('missing' as const);
};

export function BuildSheet({ ctx, onDone }: { ctx: ShopCtx; onDone: () => void }) {
  const { run } = ctx;
  const mine = run.build ? BUILDS[run.build] : undefined;
  return (
    <Sheet
      label="Builds"
      onClose={onDone}
      actions={
        mine && (
          <button className="btn primary wide" onClick={onDone}>
            Build {name(mine.star)}
          </button>
        )
      }
      head={
        <span>
          <strong>Who will you build?</strong>
          <small>Pick a star. Shops mark who you need, and bring them round more often.</small>
        </span>
      }
    >
      <div className="rd-builds" role="radiogroup" aria-label="Builds">
        {buildsFor(run.packs).map((b) => (
          <button key={b.id} className="rd-build" role="radio" aria-checked={run.build === b.id} onClick={() => ctx.send({ type: 'build', id: run.build === b.id ? null : b.id })}>
            <span className="rd-build-head">
              <Portrait id={b.star} className="rd-build-star" />
              <span>
                <strong>{b.name}</strong>
                <small>{b.text}</small>
                <span className="rd-build-items" aria-label={b.items.map((x) => ROUNDS_ITEMS[x]!.name).join(', ')}>
                  {b.items.map((x) => (
                    <ItemIcon key={x} id={x} />
                  ))}
                </span>
              </span>
            </span>
            {run.build === b.id && <Line list={b.fighters.map((id) => ({ id, state: stateOf(run, id), star: id === b.star, note: { field: 'Fighting', reserve: 'Reserve', missing: `${COSTS[id]} gold` }[stateOf(run, id)] }))} />}
          </button>
        ))}
      </div>
    </Sheet>
  );
}

export function BonusSheet({ ctx, id }: { ctx: ShopCtx; id: string }) {
  const { run } = ctx;
  const x = roundsBonuses(run).find((b) => b.id === id);
  if (!x) return null;
  const f = x.pack && factions(run).find((q) => q.pack === x.pack);
  return (
    <Sheet
      label={x.name}
      onClose={ctx.close}
      head={
        <>
          <BonusIcon bonus={x} />
          <span>
            <strong>{x.name}</strong>
            <small>{f ? `${f.count} on the field` : 'House rule'}</small>
          </span>
        </>
      }
    >
      {f ? (
        <>
          <ul className="tiers">
            {f.tiers.map((t, i) => (
              <li key={i} data-on={f.count >= f.needs[i]! || undefined}>
                <b>{f.needs[i]}</b>
                <span>
                  {t.text}. {f.count < f.needs[i]! && <em>{f.needs[i]! - f.count} more to go.</em>}
                </span>
              </li>
            ))}
          </ul>
          <Line list={packMembers(f.pack).map((c) => ({ id: c, state: stateOf(run, c), note: { field: 'Fighting', reserve: 'Reserve', missing: `${COSTS[c]} gold` }[stateOf(run, c)] }))} />
        </>
      ) : (
        <p className="sheet-text">{x.text}.</p>
      )}
    </Sheet>
  );
}

export function RivalSheet({ ctx, leave }: { ctx: ShopCtx; leave: ReactNode }) {
  const r = rival(ctx.run);
  return (
    <Sheet
      label={r.name}
      onClose={ctx.close}
      actions={leave}
      head={
        <span>
          <strong>{r.name}</strong>
          <small>
            {r.boss ? 'Boss of round' : 'Round'} {r.round}
          </small>
        </span>
      }
    >
      <p className="sheet-text">{r.mechanic}</p>
      {r.rules.map((m) => (
        <p key={m.id} className="sheet-why">
          Their rule: {m.name}. {m.text}.
        </p>
      ))}
      <Line list={[...r.squad].sort((a, b) => (a.row === b.row ? 0 : a.row === 'front' ? -1 : 1)).map((u) => ({ id: u.charId, note: `Lv ${u.level} ${u.row}` }))} />
    </Sheet>
  );
}

export function SellButton({ f, sure, onSell }: { f: Fighter; sure: boolean; onSell: () => void }) {
  return (
    <button className="btn" data-confirm={sure || undefined} onClick={onSell}>
      {sure ? 'Tap again' : 'Sell'} <Gold n={resale(f)} />
    </button>
  );
}
