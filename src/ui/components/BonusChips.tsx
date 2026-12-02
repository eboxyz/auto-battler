/**
 * The bonus strip: a chip per faction bonus (crest and progress, like 1/2), house rule, leader perk
 * and one-fight effect. Used above the crew in the shop and prep, and over the stage in fights.
 */
import { LEADERS } from '../../game/content/leaders';
import type { TeamModGroup } from '../../game/content/types';
import type { Bonus } from '../../game/run/bonuses';
import { artUrl } from '../art';
import { Portrait } from './Portrait';
import './bonuses.css';

export const GROUP_LABEL: Record<TeamModGroup, string> = {
  front: 'Front row',
  back: 'Back row',
  team: 'Whole team',
  rule: 'Rule-bender',
  economy: 'Money',
};

/** A seal per group: decorative, the English group label beside it carries the meaning. */
export const GROUP_SEAL: Record<TeamModGroup, string> = { front: '前', back: '後', team: '全', rule: '規', economy: '錢' };

export function BonusIcon({ bonus, leader }: { bonus: Bonus; leader?: string }) {
  if (bonus.pack) {
    const crest = artUrl('crests', bonus.pack);
    return crest ? <img className="bonus-crest" src={crest} alt="" draggable={false} /> : <span className="bonus-seal" aria-hidden>{bonus.name[0]}</span>;
  }
  if (bonus.kind === 'perk' && leader) return <Portrait id={LEADERS[leader]!.leader} face className="bonus-face" />;
  const icon = artUrl('mods', bonus.id);
  if (icon) return <img className="bonus-crest" src={icon} alt="" draggable={false} />;
  return (
    <span className="bonus-seal" data-group={bonus.kind === 'pending' ? 'pending' : bonus.group} aria-hidden>
      {bonus.kind === 'pending' ? '次' : GROUP_SEAL[bonus.group ?? 'team']}
    </span>
  );
}

/** What a chip says aloud: its name, whether it's on, and what it does. */
export const bonusLabel = (b: Bonus) => `${b.name}${b.count !== undefined ? `, ${b.count} of ${b.need} fighters` : ''}${b.active ? '' : ', not on yet'}: ${b.text}`;

export function BonusChips({
  list,
  leader,
  selected,
  lit,
  label,
  onTap,
}: {
  list: Bonus[];
  leader?: string;
  selected?: string | null;
  /** Chips to flash: with its name when a rule has just kicked in. */
  lit?: (id: string) => 'on' | 'named' | undefined;
  label: string;
  onTap: (b: Bonus) => void;
}) {
  return (
    <div className="bonus-chips" role="group" aria-label={label}>
      {list.map((b) => {
        const glow = lit?.(b.id);
        return (
          <button key={b.id} className="bonus-chip" data-active={b.active || undefined} data-lit={glow} aria-pressed={selected === b.id} aria-label={bonusLabel(b)} onClick={() => onTap(b)}>
            <BonusIcon bonus={b} leader={leader} />
            {b.count !== undefined && (
              <span className="bonus-count" aria-hidden>
                {b.count}/{b.need}
              </span>
            )}
            {glow === 'named' && (
              <span className="bonus-pop" aria-hidden>
                {b.name}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
