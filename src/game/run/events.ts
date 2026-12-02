/**
 * Events (docs/design.md §2, settled November 17). Each has a free choice and a trade, every
 * outcome is shown before choosing, and about one in six arrives in a lucky version that swaps the
 * trade for something much better. Gold amounts are one higher in chapter 2. Copies from events
 * don't add to a recruit's resale value.
 */
import { CHARACTERS } from '../content/characters';
import { ITEMS, itemPrice } from '../content/items';
import { PACKS, packMembers } from '../content/packs';
import { pick, pickDistinct, stream } from './rng';
import { addRecruit, canCopy, deployed, owned, placeFor } from './squad';
import { MAX_COPIES } from './squad';
import type { MapNode, RunState } from './types';

export const LUCKY_CHANCE = 1 / 6;

export type EventPick =
  /** One recruit; `ok` says who qualifies. */
  | { kind: 'recruit'; ok: (charId: string) => boolean }
  /** Any owned item, in the bag or equipped. */
  | { kind: 'item' }
  /** One of a few item ids. */
  | { kind: 'option'; options: string[] }
  /** A recruit who leaves and one who receives their copies. */
  | { kind: 'transfer' };

export interface PickArgs {
  charId?: string;
  from?: string;
  to?: string;
  /** For `item`: a bag index or an equipped recruit. */
  bag?: number;
  option?: string;
}

export interface EventChoice {
  id: string;
  label: string;
  text: string;
  cost: number;
  lucky?: boolean;
  pick?: EventPick;
  /** Why it can't be taken right now. */
  blocked?: string;
}

export interface EventCtx {
  run: RunState;
  node: MapNode;
  lucky: boolean;
  /** +1 on gold amounts in chapter 2. */
  b: number;
}

export interface EventDef {
  id: string;
  name: string;
  /** Lower for rare events. */
  weight: number;
  /** Whose portrait fronts the event. */
  host: (c: EventCtx) => string | null;
  text: (c: EventCtx) => string;
  choices: (c: EventCtx) => EventChoice[];
  apply: (c: EventCtx, choice: string, args: PickArgs) => void;
}

/* ---------- Shared pieces ---------- */

const PENDING_BUSY = 'You already have something lined up for the next fight.';

function gainCopies(run: RunState, charId: string, n: number) {
  const r = owned(run, charId);
  if (!r || !canCopy(r)) throw new Error(`${charId} can't gain copies.`);
  r.copies = Math.min(MAX_COPIES, r.copies + n);
}

const copyable = (run: RunState) => (id: string) => {
  const r = owned(run, id);
  return !!r && canCopy(r);
};

function pay(run: RunState, cost: number) {
  if (run.gold < cost) throw new Error('Not enough gold.');
  run.gold -= cost;
}

const short = (run: RunState, cost: number) => (run.gold < cost ? `Needs ${cost} gold.` : undefined);
const busy = (run: RunState) => (run.pending ? PENDING_BUSY : undefined);
const anyItem = (run: RunState) => run.bag.length > 0 || run.recruits.some((r) => r.item);

/** Two regular or two special items for Expense Report, fixed per node. */
export function expenseOptions(run: RunState, node: MapNode, special: boolean): string[] {
  const list = Object.values(ITEMS)
    .filter((i) => !!i.special === special)
    .map((i) => i.id);
  return pickDistinct(list, 2, stream(run.seed, `event:${node.id}:${special ? 'special' : 'regular'}`));
}

/** Drop-In's newcomer: someone from a starting pack you didn't pick, fixed per node. */
export function dropInChar(run: RunState, node: MapNode): string | null {
  const pool = run.unlocks.packs.filter((p) => !run.packs.includes(p))
    .flatMap(packMembers)
    .filter((id) => !owned(run, id));
  return pick(pool, stream(run.seed, `dropin:${node.id}`)) ?? null;
}

const leave: EventChoice = { id: 'leave', label: 'Walk away', text: 'Nothing changes.', cost: 0 };

/* ---------- The pool ---------- */

const LIST: EventDef[] = [
  {
    id: 'temple_sweep',
    name: 'Temple Sweep',
    weight: 1,
    host: () => 'kun_bo',
    text: (c) => (c.lucky ? "It's festival day, and Kun-bo is handing out blessings." : 'Kun-bo needs extra hands to sweep the temple courtyard before the festival.'),
    choices: ({ run, lucky }) => {
      const can = run.recruits.some((r) => canCopy(r));
      const none = can ? undefined : 'Nobody can gain a copy.';
      return [
        { id: 'help', label: 'Lend a hand', text: 'One recruit gains a copy.', cost: 0, pick: { kind: 'recruit', ok: copyable(run) }, blocked: none },
        lucky
          ? { id: 'blessing', label: 'Festival blessing', text: 'One recruit gains three copies.', cost: 0, lucky: true, pick: { kind: 'recruit', ok: copyable(run) }, blocked: none }
          : { id: 'offering', label: 'Make an offering', text: 'Your three lowest-level recruits gain a copy each.', cost: 4, blocked: short(run, 4) ?? none },
        leave,
      ];
    },
    apply: ({ run }, choice, args) => {
      if (choice === 'help') gainCopies(run, args.charId!, 1);
      if (choice === 'blessing') gainCopies(run, args.charId!, 3);
      if (choice === 'offering') {
        pay(run, 4);
        const low = run.recruits
          .filter(canCopy)
          .sort((a, b) => a.copies - b.copies || a.joined - b.joined)
          .slice(0, 3);
        for (const r of low) gainCopies(run, r.charId, 1);
      }
    },
  },
  {
    id: 'night_market',
    name: 'Night Market Shift',
    weight: 1,
    host: () => 'lao_zhang',
    text: (c) => (c.lucky ? "It's Lao Zhang's birthday, and the whole market is celebrating." : "Lao Zhang's stall is slammed and he's short-handed."),
    choices: ({ run, lucky, b }) => [
      {
        id: 'bowl',
        label: 'Grab a bowl',
        text: run.pending ? `+${1 + b} gold. (${PENDING_BUSY})` : `+${1 + b} gold, and your squad starts the next fight with 10% more health.`,
        cost: 0,
      },
      lucky
        ? { id: 'birthday', label: 'Join the party', text: `+${6 + b} gold.`, cost: 0, lucky: true }
        : {
            id: 'shift',
            label: 'Work the stall',
            text: `+${4 + b} gold, but one recruit sits out the next fight.`,
            cost: 0,
            pick: { kind: 'recruit', ok: (id) => deployed(run).some((r) => r.charId === id) },
            blocked: busy(run) ?? (deployed(run).length < 2 ? 'Needs at least two deployed recruits.' : undefined),
          },
      leave,
    ],
    apply: ({ run, b }, choice, args) => {
      if (choice === 'bowl') {
        run.gold += 1 + b;
        if (!run.pending) run.pending = { label: 'Next fight: your squad starts with 10% more health', hpPct: 0.1 };
      }
      if (choice === 'birthday') run.gold += 6 + b;
      if (choice === 'shift') {
        const name = CHARACTERS[args.charId!]!.name;
        run.gold += 4 + b;
        run.pending = { label: `Next fight: ${name} sits out`, sitOut: args.charId };
      }
    },
  },
  {
    id: 'gui_yi_books',
    name: "Gui-yi's Books",
    weight: 1,
    host: () => 'gui_yi',
    text: (c) => (c.lucky ? 'Gui-yi found a loophole and is in a generous mood.' : "Gui-yi offers to restructure your finances. Her abacus is already clacking."),
    choices: ({ run, lucky, b }) => {
      const back = lucky ? 12 + b : 7 + b;
      return [
        { id: 'sell', label: 'Sell to Gui-yi', text: 'Sell one item at its full price.', cost: 0, pick: { kind: 'item' }, blocked: anyItem(run) ? undefined : 'You have no items.' },
        {
          id: 'invest',
          label: lucky ? 'Use the loophole' : 'Invest with Gui-yi',
          text: `Pay 4 gold now; get ${back} back after your next fight.`,
          cost: 4,
          lucky: lucky || undefined,
          blocked: short(run, 4) ?? busy(run),
        },
        leave,
      ];
    },
    apply: ({ run, lucky, b }, choice, args) => {
      if (choice === 'sell') {
        let item: string | undefined;
        if (args.bag !== undefined) item = run.bag.splice(args.bag, 1)[0];
        else if (args.charId) {
          const r = owned(run, args.charId);
          item = r?.item;
          if (r) delete r.item;
        }
        if (!item) throw new Error('No such item.');
        run.gold += itemPrice(ITEMS[item]!);
      }
      if (choice === 'invest') {
        pay(run, 4);
        const back = lucky ? 12 + b : 7 + b;
        run.pending = { label: `After your next fight: +${back} gold from Gui-yi`, payout: back };
      }
    },
  },
  {
    id: 'expense_report',
    name: 'Expense Report',
    weight: 1,
    host: () => 'coco',
    text: (c) => (c.lucky ? 'Coco just closed a big deal and is spending like it.' : 'Coco has a company card, and nobody checks the receipts.'),
    choices: ({ run, node, lucky }) => [
      { id: 'regular', label: 'Expense it', text: 'Take one of two items for free.', cost: 0, pick: { kind: 'option', options: expenseOptions(run, node, false) } },
      lucky
        ? { id: 'bigdeal', label: 'Big-deal bonus', text: 'Take one of two special items for free.', cost: 0, lucky: true, pick: { kind: 'option', options: expenseOptions(run, node, true) } }
        : { id: 'special', label: 'Upgrade the order', text: 'Buy one of two special items for 4 gold (normally 6).', cost: 4, pick: { kind: 'option', options: expenseOptions(run, node, true) }, blocked: short(run, 4) },
      leave,
    ],
    apply: ({ run, node }, choice, args) => {
      if (choice === 'leave') return;
      const options = expenseOptions(run, node, choice !== 'regular');
      if (!args.option || !options.includes(args.option)) throw new Error('Pick one of the offered items.');
      if (choice === 'special') pay(run, 4);
      run.bag.push(args.option);
    },
  },
  {
    id: 'paperwork',
    name: 'Paperwork',
    weight: 1,
    host: () => 'chen_daishu',
    text: (c) => (c.lucky ? 'Chen Daishu found a refund you were owed, and she can redo a contract while she is at it.' : "Chen Daishu can redo anyone's contract, for a small favour."),
    choices: ({ run, lucky, b }) => {
      const blocked = run.recruits.length < 2 || !run.recruits.some(canCopy) ? 'Needs two recruits, one of whom can gain copies.' : undefined;
      return [
        { id: 'notarize', label: 'Notarize a form', text: `+${2 + b} gold.`, cost: 0 },
        lucky
          ? { id: 'refund', label: 'Transfer with a refund', text: `One recruit leaves; their copies go to another recruit. Plus ${4 + b} gold.`, cost: 0, lucky: true, pick: { kind: 'transfer' }, blocked }
          : { id: 'transfer', label: 'Transfer a contract', text: 'One recruit leaves; their copies go to another recruit.', cost: 0, pick: { kind: 'transfer' }, blocked },
        leave,
      ];
    },
    apply: ({ run, b }, choice, args) => {
      if (choice === 'notarize') run.gold += 2 + b;
      if (choice === 'transfer' || choice === 'refund') {
        const from = owned(run, args.from ?? '');
        const to = owned(run, args.to ?? '');
        if (!from || !to || from === to || !canCopy(to)) throw new Error('Pick someone to leave and someone who can gain copies.');
        to.copies = Math.min(MAX_COPIES, to.copies + from.copies);
        to.invested += from.invested;
        if (from.item) run.bag.push(from.item);
        run.recruits = run.recruits.filter((r) => r !== from);
        if (choice === 'refund') run.gold += 4 + b;
      }
    },
  },
  {
    id: 'stakeout',
    name: 'Stakeout',
    weight: 1,
    host: () => 'lao_zhou',
    text: (c) => (c.lucky ? "Lao Zhou cracked the case and won't take a cent." : 'Lao Zhou has been watching your next opponents from a parked car all week.'),
    choices: ({ run, lucky, b }) => [
      { id: 'cash', label: 'Take the cash', text: `+${2 + b} gold.`, cost: 0 },
      lucky
        ? { id: 'cracked', label: 'Hear the whole story', text: 'Your skills start fully charged in the next fight.', cost: 0, lucky: true, blocked: busy(run) }
        : { id: 'brief', label: 'Get the briefing', text: 'Your skills start 50% charged in the next fight.', cost: 2, blocked: short(run, 2) ?? busy(run) },
      leave,
    ],
    apply: ({ run, b }, choice) => {
      if (choice === 'cash') run.gold += 2 + b;
      if (choice === 'brief') {
        pay(run, 2);
        run.pending = { label: 'Next fight: skills start 50% charged', startCharge: 0.5 };
      }
      if (choice === 'cracked') run.pending = { label: 'Next fight: skills start fully charged', startCharge: 1 };
    },
  },
  {
    id: 'delivery_run',
    name: 'Delivery Run',
    weight: 1,
    host: () => 'a_hao',
    text: (c) => (c.lucky ? 'A-Hao owes you one, and he never forgets a favour.' : 'A-Hao can rush anything across town on his scooter, for a price.'),
    choices: ({ run, lucky }) => [
      { id: 'rerolls', label: 'Free delivery', text: "The next shop's first two rerolls are free.", cost: 0 },
      lucky
        ? { id: 'favour', label: 'Call in the favour', text: 'The next shop has two free rerolls and two extra recruit offers.', cost: 0, lucky: true }
        : { id: 'rush', label: 'Rush order', text: 'The next shop shows two extra recruit offers.', cost: 2, blocked: short(run, 2) },
      leave,
    ],
    apply: ({ run }, choice) => {
      const boost = (run.shopBoost ??= { freeRerolls: 0, extraOffers: 0 });
      if (choice === 'rerolls' || choice === 'favour') boost.freeRerolls += 2;
      if (choice === 'rush' || choice === 'favour') boost.extraOffers += 2;
      if (choice === 'rush') pay(run, 2);
    },
  },
  {
    id: 'drop_in',
    name: 'Drop-In',
    weight: 0.35,
    host: ({ run, node }) => dropInChar(run, node),
    text: ({ run, node, lucky }) => {
      const id = dropInChar(run, node);
      if (!id) return 'Someone wanted to join, but they already found a crew.';
      const d = CHARACTERS[id]!;
      return lucky ? `${d.name} has been training with your crew all week and wants in for good.` : `${d.name} from the ${PACKS[d.pack].name} heard about your crew and wants in.`;
    },
    choices: ({ run, node, lucky, b }) => {
      const id = dropInChar(run, node);
      const name = id ? CHARACTERS[id]!.name : 'They';
      const blocked = !id ? 'Nobody to recruit.' : placeFor(run, CHARACTERS[id]!.row) ? undefined : 'Your squad and reserve are full.';
      return [
        { id: 'decline', label: 'Turn them down', text: `They leave a thank-you: +${2 + b} gold.`, cost: 0 },
        {
          id: 'recruit',
          label: 'Take them on',
          text: `${name} joins at level ${lucky ? 2 : 1}. Shops never offer more copies.`,
          cost: 0,
          lucky: lucky || undefined,
          blocked,
        },
        leave,
      ];
    },
    apply: ({ run, node, lucky, b }, choice) => {
      if (choice === 'decline') run.gold += 2 + b;
      if (choice === 'recruit') {
        const id = dropInChar(run, node);
        if (!id) throw new Error('Nobody to recruit.');
        addRecruit(run, id, lucky ? 3 : 1, 0, { dropIn: true });
      }
    },
  },
];

export const EVENTS: Record<string, EventDef> = Object.fromEntries(LIST.map((d) => [d.id, d]));

export function eventCtx(run: RunState, node: MapNode): EventCtx {
  return { run, node, lucky: !!node.lucky, b: node.chapter >= 2 ? 1 : 0 };
}
