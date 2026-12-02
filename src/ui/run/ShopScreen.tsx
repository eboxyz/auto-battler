/**
 * The shop after every node, and the market's pack street. Top to bottom: the run bar, the crew
 * board, the offer shelf, then the action bar. Opening an offer puts its sheet over the shelf, so
 * the crew stays in view while comparing, and its buy button takes the primary spot.
 */
import { useEffect, useState, type CSSProperties } from 'react';
import { CHARACTERS } from '../../game/content/characters';
import { ITEMS, itemResale } from '../../game/content/items';
import { FACTION_TIERS } from '../../game/content/factions';
import { PACKS } from '../../game/content/packs';
import { PLANS } from '../../game/content/plans';
import { tierFrom } from '../../game/run/bonuses';
import { currentNode } from '../../game/run/run';
import { offerProblem, RECRUIT_PRICE, recruitOfferCount, rerollCost, roomToHire } from '../../game/run/shop';
import { copiesToNext, deployed, levelOf, owned, placeFor } from '../../game/run/squad';
import { MAX_DEPLOYED, type Offer, type RunState } from '../../game/run/types';
import { artUrl } from '../art';
import { Portrait } from '../components/Portrait';
import { BottomBar, Gold, ItemIcon, Sheet, itemLine } from './common';
import { Figure, placeArt, StreetHeader } from './street';
import { BonusBar, TargetStar } from './Plans';
import type { Dispatch } from './RunApp';
import { boardSheet, NoteLine, skillText, SquadBoard, useBoard, type Board } from './SquadBoard';

type RecruitOffer = Extract<Offer, { kind: 'recruit' }>;

/**
 * What buying a recruit offer does: a new recruit joins, or copies (one, or a pair in later shops)
 * move an owned recruit toward the next level. `short` fits a price tag; `long` is for the card.
 */
function offerEffect(run: RunState, offer: RecruitOffer) {
  const def = CHARACTERS[offer.charId]!;
  const n = offer.copies ?? 1;
  const mine = owned(run, offer.charId);
  const lv = mine ? levelOf(mine.copies) : 1;
  const after = (mine?.copies ?? 0) + n;
  const lvAfter = levelOf(after);
  const toNext = copiesToNext(after);
  const these = n > 1 ? `these ${n} copies` : 'this copy';
  if (!mine) {
    const extra = n > 1 && toNext !== null ? ` with ${n} copies, ${toNext} more to Lv 2` : '';
    return { n, mine, lv, lvAfter, levelsUp: lvAfter > 1, short: def.role, long: extra ? `Joins${extra}.` : null };
  }
  if (lvAfter > lv) return { n, mine, lv, lvAfter, levelsUp: true, short: 'Levels up now', long: `${these[0]!.toUpperCase()}${these.slice(1)} take${n > 1 ? '' : 's'} ${def.name} to Lv ${lvAfter}.` };
  return { n, mine, lv, lvAfter, levelsUp: false, short: `${toNext} more to Lv ${lv + 1}`, long: `You have ${def.name} at Lv ${lv}. After ${these}, ${toNext} more to Lv ${lv + 1}.` };
}

/** A short reason for the tag when an offer is blocked by something other than gold. */
function blockedTag(run: RunState, i: number): string | null {
  const offer = run.shop!.offers[i];
  const problem = offerProblem(run, i);
  if (!offer || !problem || run.gold < offer.price) return null;
  return problem.startsWith('Only one') ? 'Only 1 fits' : problem.includes('full') ? 'No room' : 'Can’t buy';
}

export function ShopScreen({ run, dispatch }: { run: RunState; dispatch: Dispatch }) {
  const b = useBoard(run, dispatch);
  const shop = run.shop!;
  const market = shop.market ? PACKS[shop.market] : null;
  const cost = rerollCost(shop);
  // Recruits come first in the offers, items after; sold offers stay in place as null.
  const split = recruitOfferCount(shop);
  const [sure, setSure] = useState(false);
  const room = roomToHire(run);
  const fighting = deployed(run).length;
  // Two fighters can't hold the next fight, so leaving that thin asks once.
  const thin = room > 0 && fighting < 3;
  const sheet = boardSheet(b, true) ?? (b.sel?.kind === 'offer' ? <OfferSheet key={b.sel.i} b={b} i={b.sel.i} /> : null);
  // Inspecting a copy lights up the fighter who gets it.
  const inspected = b.sel?.kind === 'offer' ? shop.offers[b.sel.i] : null;
  const upgrade = inspected?.kind === 'recruit' && owned(run, inspected.charId) ? inspected.charId : undefined;
  const scene = artUrl('scenes', market ? 'market' : 'shop');
  const backdrop = placeArt(run);

  // The shop right after the second faction joins: plans that use both are new.
  useEffect(() => {
    const node = currentNode(run);
    if (node?.kind === 'boss' && node.chapter === 1 && run.plan && PLANS[run.plan]?.packs.length === 1) b.say('New plans use both factions.', 'ok', { label: 'See plans', run: () => b.open({ kind: 'plan' }) });
    // Once, on arrival.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const leave = () => {
    if (thin && !sure) {
      setSure(true);
      b.say(`Only ${fighting} fighting. New recruits add fighters; copies level up ones you have.`, 'warn');
      return;
    }
    dispatch({ type: 'leave_shop' });
  };
  const reroll = () => {
    const err = dispatch({ type: 'reroll' });
    if (b.sel?.kind === 'offer') b.close();
    b.say(err, 'warn');
  };

  return (
    <main className="screen shop street" data-market={!!market || undefined} style={{ '--backdrop': backdrop ? `url(${backdrop})` : 'none' } as CSSProperties}>
      <StreetHeader run={run} title={market ? `${market.name.split(' ')[0]} Market` : 'The Corner Shop'} />
      <div className="crew-banner">
        <BonusBar b={b} plan />
      </div>
      <SquadBoard b={b} upgrade={upgrade} room={room > 0} />

      <section className="store" aria-label="For hire" style={{ '--scene': scene ? `url(${scene})` : 'none' } as CSSProperties}>
        <span className="sign sign-red">{market ? 'Street prices' : 'For hire'}</span>
        <div className="store-row" data-count={split}>
          {shop.offers.slice(0, split).map((o, i) => (
            <StoreRecruit key={i} b={b} i={i} offer={o} />
          ))}
        </div>
      </section>
      <section className="counter" aria-label="Items">
        {shop.offers.slice(split).map((o, k) => (
          <CounterItem key={k} b={b} i={split + k} offer={o} />
        ))}
        <button className="btn reroll" disabled={run.gold < cost} onClick={reroll}>
          <span>Reroll</span>
          {cost === 0 ? <span className="free">free</span> : <Gold n={cost} />}
        </button>
      </section>

      <BottomBar note={b.note ? <NoteLine note={b.note} /> : null} sheet={sheet}>
        <button className="btn primary wide" onClick={leave}>
          {thin && sure ? 'Leave anyway' : 'Choose next stop'}
        </button>
      </BottomBar>
    </main>
  );
}

/** Three dots of copy progress toward the next level; `adding` marks the dots this purchase fills. */
function Pips({ copies, adding = 0 }: { copies: number; adding?: number }) {
  const have = levelOf(copies) === 1 ? copies : copies - 3;
  return (
    <span className="pips" aria-hidden>
      {[0, 1, 2].map((k) => (
        <i key={k} data-on={k < have || undefined} data-adding={(k >= have && k < have + adding) || undefined} />
      ))}
    </span>
  );
}

/** A recruit for hire: standing under the shutter, with a paper price tag at their feet. */
function StoreRecruit({ b, i, offer }: { b: Board; i: number; offer: Offer | null }) {
  if (!offer || offer.kind !== 'recruit')
    return (
      <div className="store-spot sold" role="img" aria-label="Sold">
        <span className="store-fig" />
        <span className="tag tag-sold">Sold</span>
      </div>
    );
  const { run, sel } = b;
  const def = CHARACTERS[offer.charId]!;
  const fx = offerEffect(run, offer);
  const wanted = run.targets.includes(offer.charId);
  const tier = tierFrom(run, offer.charId);
  const crest = FACTION_TIERS[def.pack] ? artUrl('crests', def.pack) : null;
  const selected = sel?.kind === 'offer' && sel.i === i;
  const poor = run.gold < offer.price;
  // Blocked by room or copies, not gold: say so on the tag, not only in the card.
  const blocked = blockedTag(run, i);
  const meta = blocked ?? fx.short;
  return (
    <button
      className="store-spot"
      data-selected={selected || undefined}
      data-owned={!!fx.mine || undefined}
      data-poor={poor || undefined}
      data-blocked={blocked ? true : undefined}
      data-wanted={wanted || undefined}
      aria-pressed={selected}
      aria-label={`${def.name}${wanted ? ', in your plan' : ''}${fx.n > 1 ? `, ${fx.n} copies` : ''}, ${meta}, ${offer.price} gold${tier ? `. Fielding them turns on the ${PACKS[tier.pack].name} bonus for ${tier.tier.need}` : ''}`}
      onClick={() => b.toggle({ kind: 'offer', i })}
    >
      <span className="store-fig">
        <Figure id={offer.charId} />
        <span className="plate" aria-hidden />
      </span>
      {crest && (
        <span className="store-crest" data-lights={!!tier || undefined} aria-hidden>
          <img src={crest} alt="" draggable={false} />
          {tier && (
            <b>
              {tier.tier.need}/{tier.tier.need}
            </b>
          )}
        </span>
      )}
      {wanted && (
        <span className="store-star" aria-hidden>
          ★
        </span>
      )}
      <span className="tag" style={{ '--c1': PACKS[def.pack].colors[0] } as CSSProperties}>
        <span className="tag-name">{def.name}</span>
        <span className="tag-meta">{meta}</span>
        <span className="tag-price">
          {fx.n > 1 ? (
            <span className="tag-x" aria-hidden>
              ×{fx.n}
            </span>
          ) : (
            offer.price < RECRUIT_PRICE && <s aria-hidden>{RECRUIT_PRICE}</s>
          )}
          <Gold n={offer.price} />
        </span>
      </span>
    </button>
  );
}

function CounterItem({ b, i, offer }: { b: Board; i: number; offer: Offer | null }) {
  if (!offer || offer.kind !== 'item')
    return (
      <div className="counter-item sold" role="img" aria-label="Sold">
        Sold
      </div>
    );
  const d = ITEMS[offer.itemId]!;
  const selected = b.sel?.kind === 'offer' && b.sel.i === i;
  return (
    <button className="counter-item" data-selected={selected || undefined} data-poor={b.run.gold < offer.price || undefined} data-special={!!d.special || undefined} aria-pressed={selected} aria-label={`${d.name}, ${offer.price} gold`} onClick={() => b.toggle({ kind: 'offer', i })}>
      <ItemIcon id={d.id} />
      <span>
        <span className="counter-name">{d.name}</span>
        <Gold n={offer.price} />
      </span>
    </button>
  );
}

function OfferSheet({ b, i }: { b: Board; i: number }) {
  const { run } = b;
  const offer = run.shop!.offers[i];
  if (!offer) return null;
  const problem = offerProblem(run, i);
  const why = !problem ? null : run.gold < offer.price ? `Costs ${offer.price} gold; you have ${run.gold}.` : problem;

  if (offer.kind === 'item') {
    const d = ITEMS[offer.itemId]!;
    const buy = () => {
      const at = run.bag.length;
      const err = b.dispatch({ type: 'buy', offer: i });
      if (err) return b.say(err, 'warn');
      b.close();
      b.mark('bag');
      b.say(`${d.name} is in your bag.`, 'ok', { label: 'Equip now', run: () => b.start({ kind: 'equip', bag: at }) });
    };
    return (
      <Sheet
        label={d.name}
        onClose={b.close}
        head={
          <>
            <ItemIcon id={d.id} className="sheet-icon" />
            <span>
              <strong>{d.name}</strong>
              <small>
                {d.special ? 'Special item' : 'Item'} · resells for {itemResale(d)}
              </small>
            </span>
          </>
        }
        actions={
          <button className="btn primary wide" disabled={!!problem} onClick={buy}>
            Buy · <Gold n={offer.price} />
          </button>
        }
      >
        <p className="sheet-text">{itemLine(d.id)}</p>
        <p className="sheet-text muted">Goes to your bag. Give it to any recruit, here or before a fight.</p>
        {why && <p className="sheet-why">{why}</p>}
      </Sheet>
    );
  }

  const def = CHARACTERS[offer.charId]!;
  const fx = offerEffect(run, offer);
  const { mine, lv, n } = fx;
  const dest = mine ? null : placeFor(run, def.row);
  const full = deployed(run).length >= MAX_DEPLOYED;
  const lines: string[] = [];
  if (mine) lines.push(fx.long!);
  else if (dest) lines.push(dest.zone === 'reserve' ? `Goes to reserve: ${full ? `${MAX_DEPLOYED} already fight` : 'the rows are full'}.` : `Joins your ${dest.zone} row.`);
  if (!mine && fx.long) lines.push(fx.long);
  const tier = tierFrom(run, offer.charId);

  const buy = () => {
    const err = b.dispatch({ type: 'buy', offer: i });
    if (err) return b.say(err, 'warn');
    b.close();
    b.mark(offer.charId);
    if (mine) b.say(fx.levelsUp ? `${def.name} reached Lv ${fx.lvAfter}.` : `${def.name}: ${fx.short}.`, 'ok');
    else if (dest?.zone === 'reserve') b.say(`${def.name} is in reserve${n > 1 ? `, with ${n} copies` : ''}.`, 'ok', { label: 'Move', run: () => b.start({ kind: 'move', charId: offer.charId }) });
    else b.say(`${def.name} joined your ${dest?.zone} row${n > 1 ? ` with ${n} copies` : ''}.`, 'ok');
  };

  return (
    <Sheet
      label={def.name}
      onClose={b.close}
      head={
        <>
          <Portrait id={offer.charId} className="sheet-portrait" />
          <span>
            <strong>{def.name}</strong>
            <small>
              {def.role} · {def.row} row · {PACKS[def.pack].name}
            </small>
            {mine && copiesToNext(mine.copies) !== null && (
              <small className="sheet-progress">
                Lv {lv} <Pips copies={mine.copies} adding={n} />
              </small>
            )}
          </span>
          <TargetStar b={b} charId={offer.charId} />
        </>
      }
      actions={
        <button className="btn primary wide" disabled={!!problem} onClick={buy}>
          {mine ? (n > 1 ? `Buy ${n} copies` : 'Buy copy') : n > 1 ? `Recruit ×${n}` : 'Recruit'} · <Gold n={offer.price} />
        </button>
      }
    >
      <p className="sheet-text">{skillText(offer.charId, lv)}</p>
      {mine && fx.levelsUp && (
        <p className="sheet-text">
          At Lv {fx.lvAfter}: {skillText(offer.charId, fx.lvAfter)}
        </p>
      )}
      {lines.map((l) => (
        <p key={l} className="sheet-text muted">
          {l}
        </p>
      ))}
      {tier && (
        <p className="sheet-text sheet-tier">
          Fielding {def.name} makes {tier.tier.need} from the {PACKS[tier.pack].name}. {tier.tier.text}.
        </p>
      )}
      {why && <p className="sheet-why">{why}</p>}
    </Sheet>
  );
}
