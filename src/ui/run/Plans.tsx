/**
 * The shop's guidance: the bonus strip above the crew with the team-plan button beside it, the
 * sheets they open, and the star that adds or removes one recruit. A plan only marks who to look
 * for; it never changes what the shop offers.
 */
import { CHARACTERS } from '../../game/content/characters';
import { FACTION_TIERS } from '../../game/content/factions';
import { PACKS, packMembers } from '../../game/content/packs';
import { PLANS, plansFor, targetable, type PlanDef } from '../../game/content/plans';
import { bonuses, fielded, type Bonus } from '../../game/run/bonuses';
import { owned } from '../../game/run/squad';
import type { RunState } from '../../game/run/types';
import { artUrl } from '../art';
import { BonusChips, BonusIcon, GROUP_LABEL } from '../components/BonusChips';
import { Sheet } from './common';
import type { Board } from './SquadBoard';
import { Figure } from './street';

const have = (run: RunState, ids: string[]) => ids.filter((id) => owned(run, id)).length;

/** The strip over the crew. `plan` adds the team-plan button (the shop has it, prep doesn't). */
export function BonusBar({ b, plan }: { b: Board; plan?: boolean }) {
  const { run, sel } = b;
  return (
    <div className="bonus-bar">
      <div className="bonus-scroll">
        <BonusChips list={bonuses(run)} leader={run.leader} label="Your bonuses" selected={sel?.kind === 'bonus' ? sel.id : null} onTap={(x) => b.toggle({ kind: 'bonus', id: x.id })} />
      </div>
      {plan && (
        <button className="plan-button" aria-pressed={sel?.kind === 'plan'} aria-label={run.targets.length ? `Team plan, ${have(run, run.targets)} of ${run.targets.length} hired` : 'Pick a team plan'} onClick={() => b.toggle({ kind: 'plan' })}>
          <span aria-hidden>★ Plan</span>
          {run.targets.length > 0 && (
            <b aria-hidden>
              {have(run, run.targets)}/{run.targets.length}
            </b>
          )}
        </button>
      )}
    </div>
  );
}

/** Adds someone to the plan by hand, or drops them. Hidden for recruits who can't be bought again. */
export function TargetStar({ b, charId }: { b: Board; charId: string }) {
  const { run } = b;
  const on = run.targets.includes(charId);
  if (!on && !targetable(run.packs).includes(charId)) return null;
  return (
    <button className="target-star" aria-pressed={on} aria-label={`${on ? 'Remove' : 'Add'} ${CHARACTERS[charId]!.name} ${on ? 'from' : 'to'} your plan`} onClick={() => b.say(b.dispatch({ type: 'target', charId }), 'warn')}>
      <span aria-hidden>{on ? '★' : '☆'}</span>
      <small aria-hidden>{on ? 'In plan' : 'Plan'}</small>
    </button>
  );
}

/** Fighters in a row, showing who is on the field, in reserve or still to hire. */
function Lineup({ run, ids }: { run: RunState; ids: string[] }) {
  const on = fielded(run);
  return (
    <ul className="lineup">
      {ids.map((id) => {
        const state = on.includes(id) ? 'field' : owned(run, id) ? 'reserve' : 'missing';
        const text = { field: 'Fighting', reserve: 'Reserve', missing: 'To hire' }[state];
        return (
          <li key={id} data-state={state}>
            <span className="lineup-fig">
              <Figure id={id} />
            </span>
            <b>{CHARACTERS[id]!.name}</b>
            <small>{text}</small>
          </li>
        );
      })}
    </ul>
  );
}

export function BonusSheet({ b, id }: { b: Board; id: string }) {
  const { run } = b;
  const x = bonuses(run).find((q) => q.id === id);
  if (!x) return null;
  return (
    <Sheet
      label={x.name}
      onClose={b.close}
      head={
        <>
          <BonusIcon bonus={x} leader={run.leader} />
          <span>
            <strong>{x.name}</strong>
            <small>{kindLine(x)}</small>
          </span>
        </>
      }
    >
      {x.pack ? (
        <>
          <ul className="tiers">
            {FACTION_TIERS[x.pack]!.map((t) => (
              <li key={t.need} data-on={x.count! >= t.need || undefined}>
                <b>{t.need}</b>
                <span>
                  {t.text}. {x.count! < t.need && <em>{t.need - x.count!} more to go.</em>}
                </span>
              </li>
            ))}
          </ul>
          <Lineup run={run} ids={packMembers(x.pack)} />
        </>
      ) : (
        <p className="sheet-text">{x.text}.</p>
      )}
    </Sheet>
  );
}

function kindLine(x: Bonus): string {
  if (x.pack) return `${x.count} ${x.count === 1 ? 'fighter' : 'fighters'} on the field`;
  if (x.kind === 'perk') return "Your leader's perk";
  if (x.kind === 'pending') return 'For one fight';
  return `House rule · ${GROUP_LABEL[x.group ?? 'team']}`;
}

export function PlanSheet({ b }: { b: Board }) {
  const { run } = b;
  const plan = run.plan ? PLANS[run.plan] : undefined;
  const edited = !!plan && (plan.fighters.length !== run.targets.length || plan.fighters.some((id) => !run.targets.includes(id)));
  const pick = (id: string | null) => b.say(b.dispatch({ type: 'plan', id }), 'warn');
  return (
    <Sheet
      label="Team plan"
      onClose={b.close}
      head={
        <span>
          <strong>{plan?.name ?? (run.targets.length ? 'Your own plan' : 'Pick a team plan')}</strong>
          <small>{edited ? 'Edited by you' : (plan?.text ?? 'Shops mark the recruits you’re looking for.')}</small>
        </span>
      }
    >
      {run.targets.length > 0 && <Lineup run={run} ids={run.targets} />}
      <div className="plan-list" role="radiogroup" aria-label="Team plans">
        {plansFor(run.packs).map((p) => (
          <PlanRow key={p.id} run={run} plan={p} picked={run.plan === p.id && !edited} onPick={() => pick(p.id)} />
        ))}
        {run.targets.length > 0 && (
          <button className="btn" onClick={() => pick(null)}>
            Clear the plan
          </button>
        )}
      </div>
    </Sheet>
  );
}

function PlanRow({ run, plan, picked, onPick }: { run: RunState; plan: PlanDef; picked: boolean; onPick: () => void }) {
  return (
    <button className="plan-row" role="radio" aria-checked={picked} onClick={onPick}>
      <span className="plan-crests" aria-hidden>
        {plan.packs.map((p) => {
          const crest = artUrl('crests', p);
          return crest ? <img key={p} src={crest} alt="" /> : <i key={p}>{PACKS[p].name[0]}</i>;
        })}
      </span>
      <span className="plan-body">
        <strong>{plan.name}</strong>
        <small>{plan.fighters.map((id) => CHARACTERS[id]!.name).join(', ')}</small>
      </span>
      <span className="plan-have">
        {have(run, plan.fighters)}/{plan.fighters.length}
      </span>
    </button>
  );
}
