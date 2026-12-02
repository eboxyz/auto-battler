/**
 * Choosing a house rule (team modifier) and the second faction pack, in the street look: the crew
 * stays in view while choosing, and each choice is a signboard card. `PackCard` is the plain card
 * the start and pack screens use.
 */
import { useState, type CSSProperties } from 'react';
import { CHARACTERS } from '../../game/content/characters';
import { TEAM_MODS } from '../../game/content/modifiers';
import { PACKS, packMembers } from '../../game/content/packs';
import { FACTION_TIERS } from '../../game/content/factions';
import type { PackId } from '../../game/content/types';
import { levelOf } from '../../game/run/squad';
import type { RunState } from '../../game/run/types';
import { artUrl } from '../art';
import { GROUP_LABEL, GROUP_SEAL } from '../components/BonusChips';
import { Portrait } from '../components/Portrait';
import { BottomBar } from './common';
import { Figure, StreetHeader } from './street';

/** Your deployed crew in a line on the pavement, front row first, as context while choosing. */
function CrewLine({ run }: { run: RunState }) {
  const line = run.recruits.filter((r) => r.slot.zone !== 'reserve').sort((a, b) => (a.slot.zone === b.slot.zone ? a.slot.i - b.slot.i : a.slot.zone === 'front' ? -1 : 1));
  return (
    <section className="crew-line" aria-label="Your crew">
      {line.map((r) => {
        const lv = levelOf(r.copies);
        return (
          <span key={r.charId} className="crew-line-spot" aria-label={`${CHARACTERS[r.charId]!.name}, ${r.slot.zone} row, level ${lv}`}>
            <span className="spot-fig">
              <Figure id={r.charId} />
              <span className="fig-level" data-level={lv} aria-hidden>
                Lv{lv}
              </span>
            </span>
            <span className="plate" aria-hidden />
            <span className="crew-line-row" aria-hidden>
              {r.slot.zone === 'front' ? 'Front' : 'Back'}
            </span>
          </span>
        );
      })}
    </section>
  );
}

export function ModPick({ run, offer, title, intro, onPick }: { run: RunState; offer: string[]; title: string; intro: string; onPick: (id: string) => void }) {
  const [picked, setPicked] = useState<string | null>(null);
  return (
    <main className="screen picks street">
      <StreetHeader run={run} title={title} />
      <CrewLine run={run} />
      <p className="pick-intro">{intro}</p>
      <div className="rule-cards" role="radiogroup" aria-label="House rules">
        {offer.map((id) => {
          const m = TEAM_MODS[id]!;
          const icon = artUrl('mods', id);
          return (
            <button key={id} className="rule-card" role="radio" aria-checked={picked === id} data-group={m.group} onClick={() => setPicked(id)}>
              {icon ? (
                <img className="rule-icon" src={icon} alt="" />
              ) : (
                <span className="rule-seal" aria-hidden>
                  {GROUP_SEAL[m.group]}
                </span>
              )}
              <span className="rule-body">
                <span className="rule-head">
                  <strong>{m.name}</strong>
                  <small>{GROUP_LABEL[m.group]}</small>
                </span>
                <span className="rule-text">{m.text}.</span>
              </span>
            </button>
          );
        })}
      </div>
      <BottomBar>
        <button className="btn primary wide" disabled={!picked} onClick={() => picked && onPick(picked)}>
          {picked ? `Take ${TEAM_MODS[picked]!.name}` : 'Pick one'}
        </button>
      </BottomBar>
    </main>
  );
}

/** The plain pack card, used by the start and pack screens. */
export function PackCard({ pack, picked, onPick }: { pack: PackId; picked: boolean; onPick: () => void }) {
  const p = PACKS[pack];
  const crest = artUrl('crests', pack);
  return (
    <button className="choice pack-card" role="radio" aria-checked={picked} onClick={onPick} style={{ ['--c1' as string]: p.colors[0], ['--c2' as string]: p.colors[1] }}>
      <span className="pack-card-head">
        {crest && <img className="crest" src={crest} alt="" />}
        <span>
          <strong>{p.name}</strong>
          <small>{p.theme}</small>
        </span>
      </span>
      <span className="pack-faces">
        {packMembers(pack).map((id) => (
          <span key={id} className="pack-face">
            <Portrait id={id} face className="tile-face" />
            <small>{CHARACTERS[id]!.name}</small>
          </span>
        ))}
      </span>
    </button>
  );
}

/** A pack as a storefront sign over its recruits, who will stand in future shops. */
function PackSign({ pack, picked, onPick }: { pack: PackId; picked: boolean; onPick: () => void }) {
  const p = PACKS[pack];
  const crest = artUrl('crests', pack);
  const banner = p.area ? artUrl('areas', `${p.area}_day`) : null;
  const members = packMembers(pack);
  return (
    <button
      className="pack-sign"
      role="radio"
      aria-checked={picked}
      aria-label={`${p.name}: ${p.theme}. ${(FACTION_TIERS[pack] ?? []).map((t) => `With ${t.need} fighters: ${t.text}.`).join(' ')} Adds ${members.map((id) => CHARACTERS[id]!.name).join(', ')} to future shops.`}
      onClick={onPick}
      style={{ '--c1': p.colors[0], '--c2': p.colors[1], '--banner': banner ? `url(${banner})` : 'none' } as CSSProperties}
    >
      <span className="pack-sign-head">
        {crest && <img className="crest" src={crest} alt="" />}
        <span>
          <strong>{p.name}</strong>
          <small>{p.theme}</small>
        </span>
      </span>
      {FACTION_TIERS[pack] && (
        <span className="pack-sign-tiers">
          {FACTION_TIERS[pack].map((t) => (
            <span key={t.need}>
              <b>{t.need}</b> {t.text}.
            </span>
          ))}
        </span>
      )}
      <span className="pack-sign-crew" aria-hidden>
        {members.map((id) => (
          <span key={id} className="pack-sign-member">
            <span className="spot-fig">
              <Figure id={id} />
            </span>
            <span className="plate" />
            <small>{CHARACTERS[id]!.name}</small>
          </span>
        ))}
      </span>
    </button>
  );
}

export function PackPick({ run, offer, onPick }: { run: RunState; offer: PackId[]; onPick: (p: PackId) => void }) {
  const [picked, setPicked] = useState<PackId | null>(null);
  return (
    <main className="screen picks street">
      <StreetHeader run={run} title="Pick a second pack" />
      <p className="pick-intro">
        From now on, shops also offer the recruits on its sign. Your crew and anything already on offer stay as they are.
      </p>
      <div className="pack-signs" role="radiogroup" aria-label="Packs">
        {offer.map((p) => (
          <PackSign key={p} pack={p} picked={picked === p} onPick={() => setPicked(p)} />
        ))}
      </div>
      <BottomBar>
        <button className="btn primary wide" disabled={!picked} onClick={() => picked && onPick(picked)}>
          {picked ? `Bring in the ${PACKS[picked].name}` : 'Pick one'}
        </button>
      </BottomBar>
    </main>
  );
}
