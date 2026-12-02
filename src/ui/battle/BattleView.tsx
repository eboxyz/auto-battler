/**
 * A fight from start to result: plays the deterministic battle in real time over the iso stage,
 * pauses to inspect any fighter, then shows a brief win summary or a defeat breakdown.
 */
import { useEffect, useReducer, useRef, useState, type ReactNode } from 'react';
import { createBattle, OVERTIME_AT, statusSum, TIMEOUT_AT, type Battle, type BattleEvent, type BattleInput, type Outcome, type Unit } from '../../game/battle/engine';
import { CHARACTERS } from '../../game/content/characters';
import { describeEffect, describeSkill, skillTiming } from '../../game/content/describe';
import { ITEMS } from '../../game/content/items';
import type { StatusKind } from '../../game/content/types';
import { Portrait } from '../components/Portrait';
import { useStored } from '../stored';
import { IsoStage, koShowMs, lungeLength, type StageAnim, type StageFloat } from './IsoStage';
import { createPlayback } from './playback';

const SPEEDS = import.meta.env.DEV ? [1, 2, 4] : [1, 2];
const isSpeed = (v: unknown): v is number => typeof v === 'number' && SPEEDS.includes(v);
/** Beat between the final blow and the result screen, at 1×. */
const END_PAUSE_MS = 1600;

interface Shout {
  id: number;
  text: string;
  tone: 'overtime' | 'win' | 'lose';
  born: number;
}

export interface BattleScene {
  title: string;
  /** The encounter's advertised mechanic, repeated in the defeat breakdown. */
  mechanic: string;
  area: string;
  night: boolean;
}

/**
 * `next` labels the button that leaves the result (e.g. "Open shop" after a win, "See results"
 * after a loss); `reward` is shown with a win, e.g. the gold earned.
 */
export function BattleView({
  input,
  scene,
  onContinue,
  onReplay,
  next,
  reward,
}: {
  input: BattleInput;
  scene: BattleScene;
  onContinue: (outcome: Outcome) => void;
  onReplay?: () => void;
  next?: { win: string; lose: string };
  reward?: ReactNode;
}) {
  const [phase, setPhase] = useState<'fight' | 'report'>('fight');
  const battle = useRef<Battle | null>(null);
  if (!battle.current) battle.current = createBattle(input);
  const b = battle.current;
  if (phase === 'report') return <Report b={b} scene={scene} onContinue={() => onContinue(b.outcome!)} onReplay={onReplay} next={next} reward={reward} />;
  return <Fight b={b} scene={scene} onEnd={() => setPhase('report')} />;
}

function Fight({ b, scene, onEnd }: { b: Battle; scene: BattleScene; onEnd: () => void }) {
  const [speed, setSpeed] = useStored('battleSpeed', 1, isSpeed);
  const [paused, setPaused] = useState(false);
  const [selected, setSelected] = useState<number | null>(null);
  const [, redraw] = useReducer((x: number) => x + 1, 0);
  const anim = useRef(new Map<number, StageAnim>());
  const floats = useRef<StageFloat[]>([]);
  const shout = useRef<Shout | null>(null);
  const ended = useRef<number | null>(null);
  const nextId = useRef(1);
  const speedRef = useRef(speed);
  speedRef.current = speed;
  const runningRef = useRef(true);
  runningRef.current = !paused && selected === null;
  const onEndRef = useRef(onEnd);
  onEndRef.current = onEnd;

  const handle = (events: BattleEvent[], now: number) => {
    const get = (uid: number) => anim.current.get(uid) ?? { lunge: -1e9, hit: -1e9 };
    const float = (uid: number, text: string, kind: StageFloat['kind']) => {
      floats.current.push({ id: nextId.current++, uid, text, kind, born: now });
    };
    // Quick attackers swing more often than a dash lasts: let each dash finish before the next starts.
    const dash = (uid: number, target: number | undefined) => {
      const a = get(uid);
      if (now - a.lunge < lungeLength(speedRef.current)) return;
      anim.current.set(uid, { ...a, lunge: now, target });
    };
    for (const e of events) {
      switch (e.kind) {
        case 'attack':
          dash(e.uid, e.target);
          break;
        case 'damage':
          anim.current.set(e.uid, { ...get(e.uid), hit: now, from: e.from });
          if (e.absorbed > 0) float(e.uid, `-${e.absorbed}`, 'shield');
          if (e.amount > 0) float(e.uid, `-${e.amount}`, e.skill ? 'skill' : 'dmg');
          break;
        case 'heal':
          float(e.uid, `+${e.amount}`, 'heal');
          break;
        case 'shield':
          float(e.uid, `+${e.amount}`, 'shield');
          break;
        case 'shield_break':
          float(e.uid, 'SHIELD BROKEN', 'status');
          break;
        case 'skill': {
          dash(e.uid, undefined);
          const u = b.units.find((x) => x.uid === e.uid);
          if (u?.skill) float(e.uid, u.skill.name, 'status');
          break;
        }
        case 'spawn':
          anim.current.set(e.uid, { ...get(e.uid), spawn: now });
          break;
        case 'revive':
          anim.current.set(e.uid, { ...get(e.uid), spawn: now, ko: undefined });
          float(e.uid, 'BACK UP', 'heal');
          break;
        case 'last_stand':
          float(e.uid, 'HOLDS ON', 'status');
          break;
        case 'ko':
          anim.current.set(e.uid, { ...get(e.uid), ko: now });
          break;
        case 'overtime':
          shout.current = { id: nextId.current++, text: 'OVERTIME', tone: 'overtime', born: now };
          break;
        case 'end':
          ended.current = now;
          shout.current = { id: nextId.current++, text: e.outcome === 'win' ? 'WIN' : 'LOSE', tone: e.outcome, born: now };
          break;
        case 'status':
        case 'charge':
          break;
      }
    }
  };

  useEffect(() => {
    // Start-of-fight effects (opening shields, charms) happen before the first tick.
    handle(b.events, performance.now());
    const play = createPlayback(b);
    let raf = 0;
    let done = false;
    const frame = () => {
      const now = performance.now();
      play(now, speedRef.current, runningRef.current, (events) => handle(events, now));
      floats.current = floats.current.filter((f) => now - f.born < 1600).slice(-60);
      if (shout.current && !ended.current && now - shout.current.born > 1200) shout.current = null;
      if (b.outcome && ended.current !== null && now - ended.current >= END_PAUSE_MS / speedRef.current) {
        done = true;
        onEndRef.current();
        return;
      }
      redraw();
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      if (!done) cancelAnimationFrame(raf);
    };
    // The battle object is fixed for this component's life.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const now = performance.now();
  // Fallen helpers leave the board once they've toppled, so the front row doesn't fill with bodies.
  const shown = b.units.filter((u) => u.alive || !u.helper || now - (anim.current.get(u.uid)?.ko ?? 0) < koShowMs(speed));
  const inspected = selected !== null ? b.units.find((u) => u.uid === selected) : undefined;
  const overtime = b.t > OVERTIME_AT;
  const clock = overtime ? `${Math.ceil((TIMEOUT_AT - b.t) / 1000)} s left` : `${Math.floor(b.t / 1000)} s`;

  return (
    <div className="battle" data-night={scene.night}>
      <header className="battle-top">
        <span className="battle-title">{scene.title}</span>
        <span className="battle-clock" data-overtime={overtime}>
          {overtime && <b>Overtime</b>}
          {clock}
        </span>
      </header>
      <IsoStage
        units={shown}
        anim={anim.current}
        floats={floats.current}
        now={now}
        speed={speed}
        area={scene.area}
        night={scene.night}
        selected={selected}
        onTap={(u) => !b.outcome && setSelected(u.uid === selected ? null : u.uid)}
      />
      {shout.current && (
        <div key={shout.current.id} className="impact" data-tone={shout.current.tone} aria-live="polite">
          {shout.current.text}
        </div>
      )}
      {inspected ? (
        <Inspect
          u={inspected}
          b={b}
          onClose={() => {
            setSelected(null);
            setPaused(false);
          }}
        />
      ) : (
        <footer className="battle-controls">
          <button className="btn" onClick={() => setPaused(!paused)} disabled={!!b.outcome}>
            {paused ? 'Resume' : 'Pause'}
          </button>
          <div className="seg" role="group" aria-label="Battle speed">
            {SPEEDS.map((v) => (
              <button key={v} aria-pressed={speed === v} onClick={() => setSpeed(v)}>
                {v}×
              </button>
            ))}
          </div>
          {paused && <span className="battle-hint">Tap a fighter to inspect</span>}
        </footer>
      )}
    </div>
  );
}

/* ---------- Inspect ---------- */

const STATUS_TEXT: Record<StatusKind, (v: number) => string> = {
  stun: () => 'Stunned',
  taunt: () => 'Drawing enemy attacks',
  guard: (v) => `Takes ${Math.round(v * 100)}% less damage`,
  exposed: (v) => `Takes ${Math.round(v * 100)}% more damage`,
  weak: (v) => `Deals ${Math.round(v * 100)}% less damage`,
  power: (v) => `Deals ${Math.round(v * 100)}% more damage`,
  haste: (v) => `Attacks ${Math.round(v * 100)}% faster`,
};

function Inspect({ u, b, onClose }: { u: Unit; b: Battle; onClose: () => void }) {
  const def = CHARACTERS[u.id];
  const item = u.item ? ITEMS[u.item] : undefined;
  const summoner = u.helper ? b.units.find((x) => x.uid === u.summoner) : undefined;
  // Group statuses by kind so stacks read as one line.
  const kinds = [...new Set(u.statuses.map((s) => s.kind))];
  const waiting = u.skill && u.charge >= 1 && u.alive;
  return (
    <section className="inspect" role="dialog" aria-label={`${u.name} details`}>
      <div className="inspect-head">
        <Portrait id={u.art} face className="inspect-face" />
        <div>
          <strong>{u.name}</strong>
          <span className="muted">
            {u.side === 'them' ? 'Rival · ' : ''}
            {u.helper ? `Helper summoned by ${summoner?.name ?? 'an ally'}` : `${def?.role ?? ''} · Level ${u.level} · ${u.row === 'front' ? 'Front' : 'Back'} row`}
          </span>
        </div>
      </div>
      <div className="inspect-stats">
        {u.alive ? (
          <span>
            <b>{Math.max(0, Math.ceil(u.hp))}</b> / {u.maxHp} health{u.shield > 0 && <em> +{u.shield} shield</em>}
          </span>
        ) : (
          <span>
            <b>Knocked out</b> · {u.maxHp} max health
          </span>
        )}
        <span>
          {Math.round(u.atk)} damage every {(u.interval / 1000).toFixed(1)} s
        </span>
      </div>
      {u.skill && (
        <div className="inspect-skill">
          <b>{u.skill.name}</b>
          <span className="muted">
            {!u.alive ? 'Out of the fight' : u.spent ? 'Used' : waiting ? 'Ready, waiting for a free helper space or a fallen ally' : `${Math.round(u.charge * 100)}% charged`} · {skillTiming(u.skill)}
          </span>
          {describeSkill(u.skill, u.level).map((line) => (
            <span key={line}>{line}</span>
          ))}
          {def?.onStart && <span>{def.onStart.effects.map((e) => `Start of fight: ${describeEffect(e, u.level)}.`).join(' ')}</span>}
          {def?.onHelperDown && <span>{def.onHelperDown.effects.map((e) => `When an allied helper falls: ${describeEffect(e, u.level)}.`).join(' ')}</span>}
        </div>
      )}
      {kinds.length > 0 && (
        <ul className="inspect-status">
          {kinds.map((k) => {
            const until = Math.max(...u.statuses.filter((s) => s.kind === k).map((s) => s.until));
            return (
              <li key={k}>
                {STATUS_TEXT[k](statusSum(u, k))}
                <span className="muted">{until === Infinity ? ' · rest of fight' : ` · ${((until - b.t) / 1000).toFixed(1)} s`}</span>
              </li>
            );
          })}
        </ul>
      )}
      {item && (
        <p className="inspect-item">
          <b>{item.name}</b> {item.text}.
        </p>
      )}
      <p className="muted inspect-tally">
        This fight: {u.tally.dealt} damage dealt, {u.tally.taken} taken
        {u.tally.healed > 0 && `, ${u.tally.healed} healed`}
        {u.tally.shielded > 0 && `, ${u.tally.shielded} shielded`}.
      </p>
      <button className="btn primary wide" onClick={onClose} autoFocus>
        Resume
      </button>
    </section>
  );
}

/* ---------- Result ---------- */

interface Row {
  u: Unit;
  dealt: number;
  taken: number;
  healed: number;
  shielded: number;
  helpers: boolean;
}

/** One row per recruit, with their helpers' damage folded into the summoner. */
function rows(b: Battle, side: 'you' | 'them'): Row[] {
  const out = new Map<number, Row>();
  for (const u of b.units) if (u.side === side && !u.helper) out.set(u.uid, { u, ...u.tally, helpers: false });
  for (const h of b.units) {
    if (h.side !== side || !h.helper) continue;
    const r = out.get(h.summoner ?? -1);
    if (!r) continue;
    r.dealt += h.tally.dealt;
    r.helpers = true;
  }
  return [...out.values()];
}

function Report({ b, scene, onContinue, onReplay, next, reward }: { b: Battle; scene: BattleScene; onContinue: () => void; onReplay?: () => void; next?: { win: string; lose: string }; reward?: ReactNode }) {
  const [details, setDetails] = useState(false);
  const win = b.outcome === 'win';
  const mine = rows(b, 'you');
  const top = [...mine].sort((p, q) => q.dealt - p.dealt)[0];
  const secs = (b.t / 1000).toFixed(1);
  const headline = win ? `Won in ${secs} s` : b.reason === 'timeout' ? 'Out of time' : `Defeated at ${secs} s`;
  const sub = win
    ? top && top.dealt > 0
      ? `Top hitter: ${top.u.name}, ${top.dealt} damage${top.helpers ? ' with helpers' : ''}.`
      : ''
    : b.reason === 'timeout'
      ? 'At 30 s the rivals had kept more of their health.'
      : 'Your squad was knocked out.';
  return (
    <div className="report" data-win={win}>
      <div className="report-body">
        <h1>{headline}</h1>
        {win && reward && <p className="report-reward">{reward}</p>}
        {sub && <p>{sub}</p>}
        {!win && (
          <p className="report-mechanic">
            <b>{scene.title}:</b> {scene.mechanic}
          </p>
        )}
        <ul className="report-squad">
          {mine.map((r) => (
            <li key={r.u.uid} data-alive={r.u.alive}>
              <Portrait id={r.u.id} face className="report-face" />
              <span>
                <b>{r.u.name}</b>
                <span className="muted">
                  {r.dealt} dmg{r.healed > 0 && ` · ${r.healed} heal`}
                  {r.shielded > 0 && ` · ${r.shielded} shield`}
                  {!r.u.alive && ' · knocked out'}
                </span>
              </span>
            </li>
          ))}
        </ul>
        {!win && (
          <button className="btn wide" aria-expanded={details} onClick={() => setDetails(!details)}>
            {details ? 'Hide breakdown' : 'Show breakdown'}
          </button>
        )}
        {details && (
          <>
            <Breakdown title="Your squad" list={mine} />
            <Breakdown title="Rivals" list={rows(b, 'them')} />
          </>
        )}
      </div>
      <footer className="report-actions">
        {onReplay && (
          <button className="btn" onClick={onReplay}>
            Replay
          </button>
        )}
        <button className="btn primary" onClick={onContinue}>
          {(win ? next?.win : next?.lose) ?? 'Continue'}
        </button>
      </footer>
    </div>
  );
}

function Breakdown({ title, list }: { title: string; list: Row[] }) {
  return (
    <table className="breakdown">
      <caption>{title}</caption>
      <thead>
        <tr>
          <th scope="col">Fighter</th>
          <th scope="col">Dealt</th>
          <th scope="col">Taken</th>
          <th scope="col">Healed</th>
          <th scope="col">Shields</th>
        </tr>
      </thead>
      <tbody>
        {list.map((r) => (
          <tr key={r.u.uid}>
            <th scope="row">
              {r.u.name}
              {r.helpers && '*'}
            </th>
            <td>{r.dealt}</td>
            <td>{r.taken}</td>
            <td>{r.healed}</td>
            <td>{r.shielded}</td>
          </tr>
        ))}
      </tbody>
      {list.some((r) => r.helpers) && (
        <tfoot>
          <tr>
            <td colSpan={5}>* includes damage from their helpers</td>
          </tr>
        </tfoot>
      )}
    </table>
  );
}
