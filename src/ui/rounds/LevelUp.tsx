/** The moment someone reaches level 3: they fill the screen, with the skill they've just gained. */
import { useEffect, useRef } from 'react';
import { CHARACTERS } from '../../game/content/characters';
import { describeSkill } from '../../game/content/describe';
import { LEVEL_3 } from '../../game/rounds/content';
import { Figure } from '../run/street';

export function LevelUp({ charId, onClose }: { charId: string; onClose: () => void }) {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => ref.current?.focus({ preventScroll: true }), []);
  const def = CHARACTERS[charId]!;
  const changed = LEVEL_3[charId];
  const skill = changed ?? def.skill;
  return (
    <button ref={ref} className="rd-levelup" onClick={onClose} aria-label={`${def.name} reached level 3. ${skill.name}: ${skill.text}. Tap to carry on`}>
      <span className="rd-rays" aria-hidden />
      <span className="rd-levelup-fig" aria-hidden>
        <Figure id={charId} />
      </span>
      <span className="rd-levelup-name">{def.name}</span>
      <span className="rd-levelup-lv">Level 3</span>
      <span className="rd-levelup-skill">
        <b>{changed ? `New skill: ${skill.name}` : `${skill.name}, at full power`}</b>
        {describeSkill(skill, 3).join(' ')}
      </span>
      <small>Tap to carry on</small>
    </button>
  );
}
