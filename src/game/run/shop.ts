/**
 * The shop (docs/design.md §6) and the market's pack street (§2).
 * Regular: three recruit offers and one item. The first offer leans toward an owned recruit who
 * can still level; the others draw from core plus your packs. The run's first shop offers only new
 * recruits, one from your chosen pack, since two fighters can't hold node 2. Offers in one refresh are always
 * different characters. Max-level recruits and Drop-Ins leave the pool.
 * Market: four offers from one of your packs at 2 gold, plus the regular item and two specials.
 * Later shops (once the second pack has joined) progress (design §6): the first offer comes as a
 * pair, two copies for 5 gold, and about one shop in three adds a special item at 6 gold.
 */
import { CHARACTERS } from '../content/characters';
import { ITEM_PRICE, ITEMS, SPECIAL_PRICE } from '../content/items';
import { TEAM_MODS } from '../content/modifiers';
import { packMembers } from '../content/packs';
import type { PackId } from '../content/types';
import { pick, stream, type Rng } from './rng';
import { addRecruit, canCopy, deployed, MAX_COPIES, owned, placeFor } from './squad';
import { MAX_DEPLOYED, type Offer, type RunState, type ShopState } from './types';

export const RECRUIT_PRICE = 3;
export const MARKET_PRICE = 2;
export const REROLL_PRICE = 1;
/** Two copies sold together in later shops: a gold cheaper than buying them one at a time. */
export const PAIR_PRICE = 5;
export const LATE_SPECIAL_CHANCE = 1 / 3;

/** Shops after the second pack joins (the chapter 1 boss) offer pairs and occasional specials. */
export const lateShop = (run: RunState, shop: ShopState) => !shop.market && !shop.first && run.packs.length > 1;

/** How many offers are recruits: they come first in `offers`, items after. */
export const recruitOfferCount = (shop: ShopState) => (shop.market ? MARKET_OFFERS : SHOP_OFFERS) + shop.extraOffers;
const SHOP_OFFERS = 3;
const MARKET_OFFERS = 4;

/** Characters the shop can offer: core plus your packs (or one pack street), minus maxed and Drop-Ins. */
export function shopPool(run: RunState, market?: PackId): string[] {
  const packs = market ? [market] : (['core', ...run.packs] as PackId[]);
  return packs.flatMap(packMembers).filter((id) => {
    const r = owned(run, id);
    return !r || canCopy(r);
  });
}

function drawOffers(run: RunState, shop: ShopState): (Offer | null)[] {
  const rng: Rng = stream(run.seed, `shop:${shop.node}:${shop.rerolls}`);
  const pool = shopPool(run, shop.market);
  const price = shop.market ? MARKET_PRICE : RECRUIT_PRICE;
  const count = recruitOfferCount(shop);
  const chosen: string[] = [];
  const draw = (from: string[]) => {
    const id = pick(
      from.filter((x) => !chosen.includes(x)),
      rng,
    );
    if (id) chosen.push(id);
    return id;
  };

  if (shop.first) {
    // The run's first shop fills the squad: only new recruits, one of them from your chosen pack.
    const fresh = pool.filter((id) => !owned(run, id));
    draw(fresh.filter((id) => CHARACTERS[id]!.pack === run.packs[0])) ?? draw(fresh);
    while (chosen.length < count && draw(fresh));
  } else {
    // Slot 1 leans toward someone you own who can still level.
    draw(pool.filter((id) => owned(run, id))) ?? draw(pool);
  }
  while (chosen.length < count && draw(pool));

  const late = lateShop(run, shop);
  const recruits: (Offer | null)[] = Array.from({ length: count }, (_, i) => {
    const id = chosen[i];
    if (!id) return null;
    // Later shops sell the first offer as a pair when two more copies fit.
    if (late && i === 0 && (owned(run, id)?.copies ?? 0) + 2 <= MAX_COPIES) return { kind: 'recruit', charId: id, price: PAIR_PRICE, copies: 2 };
    return { kind: 'recruit', charId: id, price };
  });
  const regular = Object.values(ITEMS).filter((i) => !i.special);
  const items: Offer[] = [{ kind: 'item', itemId: pick(regular, rng)!.id, price: ITEM_PRICE }];
  if (late && rng() < LATE_SPECIAL_CHANCE) items.push({ kind: 'item', itemId: pick(Object.values(ITEMS).filter((i) => i.special), rng)!.id, price: SPECIAL_PRICE });
  if (shop.market) {
    const specials = Object.values(ITEMS).filter((i) => i.special);
    const a = pick(specials, rng)!;
    const b = pick(
      specials.filter((s) => s !== a),
      rng,
    )!;
    items.push({ kind: 'item', itemId: a.id, price: SPECIAL_PRICE }, { kind: 'item', itemId: b.id, price: SPECIAL_PRICE });
  }
  return [...recruits, ...items];
}

export function openShop(run: RunState, node: string, opts: { market?: PackId; first?: boolean } = {}): ShopState {
  const boost = run.shopBoost ?? { freeRerolls: 0, extraOffers: 0 };
  const discount = run.mods.reduce((n, id) => n + (TEAM_MODS[id]?.gold?.freeRerolls ?? 0), 0);
  const shop: ShopState = {
    node,
    market: opts.market,
    offers: [],
    rerolls: 0,
    freeRerolls: boost.freeRerolls + discount,
    extraOffers: boost.extraOffers,
    first: !!opts.first,
  };
  run.shopBoost = null;
  shop.offers = drawOffers(run, shop);
  return shop;
}

export const rerollCost = (shop: ShopState) => (shop.freeRerolls > 0 ? 0 : REROLL_PRICE);

export function reroll(run: RunState) {
  const shop = run.shop!;
  const cost = rerollCost(shop);
  if (run.gold < cost) throw new Error('Not enough gold to reroll.');
  run.gold -= cost;
  if (shop.freeRerolls > 0) shop.freeRerolls--;
  shop.rerolls++;
  shop.offers = drawOffers(run, shop);
}

/** Why an offer can't be bought right now, or null. */
export function offerProblem(run: RunState, index: number): string | null {
  const offer = run.shop?.offers[index];
  if (!offer) return 'Sold.';
  if (run.gold < offer.price) return `Needs ${offer.price} gold.`;
  if (offer.kind === 'recruit') {
    const r = owned(run, offer.charId);
    if (r && !canCopy(r)) return 'Already at level 3.';
    if (r && r.copies + (offer.copies ?? 1) > MAX_COPIES) return 'Only one more copy fits.';
    if (!r && !placeFor(run, CHARACTERS[offer.charId]!.row)) return 'Squad and reserve are full: sell someone first.';
  }
  return null;
}

export function buy(run: RunState, index: number) {
  const problem = offerProblem(run, index);
  if (problem) throw new Error(problem);
  const shop = run.shop!;
  const offer = shop.offers[index]!;
  run.gold -= offer.price;
  shop.offers[index] = null;
  if (offer.kind === 'item') {
    run.bag.push(offer.itemId);
    return;
  }
  const n = offer.copies ?? 1;
  const r = owned(run, offer.charId);
  if (r) {
    r.copies += n;
    r.invested += offer.price;
  } else addRecruit(run, offer.charId, n, offer.price);
}

/** Empty fighting slots, counted only while a new recruit is on offer and affordable: the shop's nudge. */
export function roomToHire(run: RunState): number {
  const room = MAX_DEPLOYED - deployed(run).length;
  if (room <= 0 || !run.shop) return 0;
  const hireable = run.shop.offers.some((o, i) => o?.kind === 'recruit' && !owned(run, o.charId) && !offerProblem(run, i));
  return hireable ? room : 0;
}
