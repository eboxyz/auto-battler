/**
 * The game is the run (src/ui/run/). Dev builds also keep a battle lab for trying any squad
 * against any encounter, and a roster browser that proves content and art load end to end.
 */
import { useState, type CSSProperties } from 'react';
import { CHARACTERS } from './game/content/characters';
import { describeSkill, skillTiming } from './game/content/describe';
import { ENCOUNTERS, encounterInput, encounterScene, type EncounterDef } from './game/content/encounters';
import { TEAM_MODS } from './game/content/modifiers';
import { PACKS } from './game/content/packs';
import type { CharacterDef, PackId } from './game/content/types';
import { artUrl } from './ui/art';
import { BattleView } from './ui/battle/BattleView';
import { Portrait } from './ui/components/Portrait';
import { PRESETS } from './ui/dev/presets';
import { Home } from './ui/Home';
import { useStored } from './ui/stored';

type Tab = 'play' | 'lab' | 'roster';

/** Dev only: `?fight=<preset>/<encounter>` opens straight into a battle, for quick checks and screenshots. */
function deepLink(): { preset: string; encounter: string } | null {
  if (!import.meta.env.DEV) return null;
  const v = new URLSearchParams(location.search).get('fight');
  const [preset, encounter] = v?.split('/') ?? [];
  return preset && encounter ? { preset, encounter } : null;
}
const isTab = (v: unknown): v is Tab => v === 'play' || v === 'lab' || v === 'roster';
const isString = (v: unknown): v is string => typeof v === 'string';

export function App() {
  if (!import.meta.env.DEV) return <Home />;
  return <DevApp />;
}

function DevApp() {
  const [stored, setTab] = useStored<Tab>('devTab', 'play', isTab);
  const tab: Tab = ['run', 'rounds'].some((k) => new URLSearchParams(location.search).has(k)) ? 'play' : stored;
  const [presetId, setPresetId] = useStored('labPreset', PRESETS[0]!.id, isString);
  const [encId, setEncId] = useStored('labEncounter', 'c1_opening', isString);
  const [fight, setFight] = useState<number | null>(() => (deepLink() ? 0 : null));
  const link = deepLink();
  const preset = PRESETS.find((p) => p.id === (link?.preset ?? presetId)) ?? PRESETS[0]!;
  const enc = ENCOUNTERS[link?.encounter ?? encId] ?? ENCOUNTERS.c1_opening!;

  if (tab === 'play' && fight === null) return <Home onDev={(t) => setTab(t)} />;

  if (fight !== null) {
    const scene = encounterScene(enc);
    return (
      <BattleView
        key={fight}
        input={encounterInput(enc, preset.squad)}
        scene={{ title: enc.name, mechanic: enc.mechanic, ...scene }}
        onContinue={() => {
          if (link) history.replaceState(null, '', location.pathname);
          setFight(null);
        }}
        onReplay={() => setFight(fight + 1)}
      />
    );
  }

  return (
    <main className="shell">
      <header className="shell-head">
        <h1>Taipei Battler</h1>
        <nav className="seg" aria-label="Screens">
          <button onClick={() => setTab('play')}>Play</button>
          <button aria-pressed={tab === 'lab'} onClick={() => setTab('lab')}>
            Battle lab
          </button>
          <button aria-pressed={tab === 'roster'} onClick={() => setTab('roster')}>
            Roster
          </button>
        </nav>
      </header>
      {tab === 'lab' ? (
        <Lab presetId={preset.id} encId={enc.id} onPreset={setPresetId} onEncounter={setEncId} onFight={() => setFight(0)} />
      ) : (
        <Roster />
      )}
    </main>
  );
}

function Lab({ presetId, encId, onPreset, onEncounter, onFight }: { presetId: string; encId: string; onPreset: (id: string) => void; onEncounter: (id: string) => void; onFight: () => void }) {
  const preset = PRESETS.find((p) => p.id === presetId)!;
  const enc = ENCOUNTERS[encId]!;
  return (
    <div className="lab">
      <p className="muted">Pick a squad and an encounter. The run loop replaces this screen later.</p>
      <h2>Your squad</h2>
      <div className="pick-list" role="radiogroup" aria-label="Your squad">
        {PRESETS.map((p) => (
          <button key={p.id} role="radio" aria-checked={p.id === presetId} className="pick" onClick={() => onPreset(p.id)}>
            <span className="pick-faces">
              {p.squad.map((s) => (
                <Portrait key={s.charId} id={s.charId} face className="pick-face" />
              ))}
            </span>
            <span>{p.name}</span>
          </button>
        ))}
      </div>
      <SquadLine list={preset.squad} />
      <h2>Rivals</h2>
      <div className="pick-list" role="radiogroup" aria-label="Encounter">
        {Object.values(ENCOUNTERS).map((e) => (
          <button key={e.id} role="radio" aria-checked={e.id === encId} className="pick" onClick={() => onEncounter(e.id)}>
            <span className="pick-tag" data-kind={e.kind}>
              {e.chapter}·{e.kind === 'standard' ? 'fight' : e.kind}
            </span>
            <span>{e.name}</span>
          </button>
        ))}
      </div>
      <EncounterLine e={enc} />
      <div className="lab-go">
        <button className="btn primary wide" onClick={onFight}>
          Fight {enc.name}
        </button>
      </div>
    </div>
  );
}

function SquadLine({ list }: { list: { charId: string; row: string; level: number; item?: string }[] }) {
  return (
    <p className="muted squad-line">
      {list.map((s) => `${CHARACTERS[s.charId]?.name}${s.level > 1 ? ` L${s.level}` : ''} (${s.row})`).join(', ')}
    </p>
  );
}

function EncounterLine({ e }: { e: EncounterDef }) {
  return (
    <>
      <p className="squad-line">{e.mechanic}</p>
      {e.mod && (
        <p className="squad-line">
          <strong>{TEAM_MODS[e.mod]?.name}:</strong> {TEAM_MODS[e.mod]?.text}
        </p>
      )}
      <SquadLine list={e.squad} />
    </>
  );
}

/* ---------- Roster ---------- */

const ORDER: PackId[] = ['core', 'miaokou', 'molong', 'yuejian', 'jintangchi', 'tongtian', 'rivals'];

function Roster() {
  return (
    <div className="roster">
      {ORDER.map((pack) => {
        const members = Object.values(CHARACTERS).filter((c) => c.pack === pack);
        if (!members.length) return null;
        const p = PACKS[pack];
        const crest = artUrl('crests', pack);
        return (
          <section key={pack} className="pack" style={{ ['--c1' as string]: p.colors[0], ['--c2' as string]: p.colors[1] } as CSSProperties}>
            <h2>
              {crest && <img className="crest" src={crest} alt="" />}
              <span>
                {p.name}
                <small>{p.theme}</small>
              </span>
            </h2>
            <ul>
              {members.map((c) => (
                <Card key={c.id} c={c} />
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

function Card({ c }: { c: CharacterDef }) {
  const sprite = artUrl('sprites', c.id);
  return (
    <li className="card">
      <div className="card-art">
        <Portrait id={c.id} />
        {sprite && <img className="sprite" src={sprite} alt="" />}
      </div>
      <div className="info">
        <strong>{c.name}</strong>
        <span className="meta">
          {c.role} · {c.row} row · {c.stats.hp} health
        </span>
        <span className="skill">
          <b>{c.skill.name}</b> {describeSkill(c.skill, 1).join(' ')} {skillTiming(c.skill)}.
        </span>
        {c.onStart && <span className="skill">{c.onStart.text}.</span>}
        {c.onHelperDown && <span className="skill">{c.onHelperDown.text}.</span>}
      </div>
    </li>
  );
}
