import type { CSSProperties } from 'react';
import { CHARACTERS } from '../../game/content/characters';
import { PACKS } from '../../game/content/packs';
import { artUrl } from '../art';

/** A character's portrait in their pack colours, or their last Chinese character until art exists. */
export function Portrait({ id, face = false, className = '', style }: { id: string; face?: boolean; className?: string; style?: CSSProperties }) {
  const def = CHARACTERS[id];
  const url = artUrl('characters', id);
  const [c1, c2] = def ? PACKS[def.pack].colors : ['#33276a', '#120c2e'];
  return (
    <div className={`portrait ${face ? 'face' : ''} ${className}`} style={{ ['--c1' as string]: c1, ['--c2' as string]: c2, ...style }}>
      {url ? (
        <img src={url} alt="" loading="lazy" draggable={false} />
      ) : (
        <div className="initials" style={{ fontSize: face ? 16 : 40 }} aria-hidden>
          {def?.nameZh.slice(-1) ?? '?'}
        </div>
      )}
    </div>
  );
}
