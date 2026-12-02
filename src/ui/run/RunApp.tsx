/**
 * Plays a run: loads and saves the profile and the active run, routes each phase to its screen, and
 * runs fights through the battle view.
 *
 * Saving: every accepted action saves the run; the profile is saved whenever it changes (an
 * achievement, a finished run, a purchase). A finished run is recorded into the profile before the
 * run itself is saved as over, so a reload at any point can't pay twice (recordRun is idempotent).
 * Dev links (`?run=`) play in memory and never touch the saved run.
 */
import { useEffect, useState } from 'react';
import { CHARACTERS } from '../../game/content/characters';
import { encounterScene } from '../../game/content/encounters';
import { LEADERS } from '../../game/content/leaders';
import type { PackId } from '../../game/content/types';
import { ACHIEVEMENT_BY_ID, buyPack, checkAchievements, recordRun, unlockSnapshot, type Profile } from '../../game/profile/profile';
import { browserStore, clearRun, loadProfile, loadRun, saveProfile, saveRun } from '../../game/profile/save';
import { act, battleFor, fightGold, newRun, type Action } from '../../game/run/run';
import { fightOutcome } from '../../game/run/replay';
import { fightBonuses, rivalBonuses } from '../../game/run/bonuses';
import { newSeed } from '../../game/run/rng';
import type { RunState } from '../../game/run/types';
import { BattleView } from '../battle/BattleView';
import { Gold } from './common';
import { AbandonContext } from './profileUi';
import { devRun } from '../dev/runLinks';
import { EventScreen } from './EventScreen';
import { MapScreen } from './MapScreen';
import { ModPick, PackPick } from './Picks';
import { PrepScreen } from './PrepScreen';
import { JournalScreen, PacksScreen } from './ProfileScreens';
import { ResultScreen, VictoryScreen } from './ResultScreen';
import { ShopScreen } from './ShopScreen';
import { StartScreen } from './StartScreen';
import './run.css';

export type Dispatch = (a: Action) => string | null;

type Side = 'journal' | 'packs' | null;

function boot() {
  const store = browserStore();
  const dev = devRun();
  const profile = loadProfile(store);
  const run = dev ? { value: dev } : loadRun(store);
  const problems = [profile.problem && 'Your profile', 'problem' in run && run.problem && 'Your saved run'].filter(Boolean);
  return {
    store: dev ? null : store,
    profile: profile.value,
    run: run.value,
    notice: problems.length ? `${problems.join(' and ')} couldn't be loaded, so ${problems.length > 1 ? 'they were' : 'it was'} set aside.` : !store ? "This browser won't let the game save, so progress lasts only until you close the page." : null,
  };
}

/** `onDev` (dev builds only) links the start screen to the battle lab and roster. */
export function RunApp({ onDev, onHome }: { onDev?: (tab: 'lab' | 'roster') => void; onHome?: () => void }) {
  const [init] = useState(boot);
  const { store } = init;
  const [profile, setProfile] = useState<Profile>(init.profile);
  const [run, setRun] = useState<RunState | null>(init.run);
  const [side, setSide] = useState<Side>(null);
  const [notice, setNotice] = useState<string | null>(init.notice);
  const [toasts, setToasts] = useState<string[]>([]);

  const updateProfile = (p: Profile) => {
    if (p === profile) return;
    const fresh = Object.keys(p.achievements).filter((id) => !profile.achievements[id]);
    if (fresh.length) setToasts((t) => [...t, ...fresh]);
    setProfile(p);
    saveProfile(store, p);
  };

  /** Saves a new run state, recording achievements and, once it's over, the whole run. */
  const commit = (next: RunState) => {
    let p = checkAchievements(profile, next).profile;
    if (next.phase.kind === 'over') p = recordRun(p, next);
    updateProfile(p);
    setRun(next);
    saveRun(store, next);
  };

  /** Applies an action; returns the reason when it's refused, so screens can say why. */
  const dispatch: Dispatch = (a) => {
    if (!run) return 'No run.';
    try {
      commit(act(run, a));
      return null;
    } catch (e) {
      return e instanceof Error ? e.message : String(e);
    }
  };

  const start = (leader: string, pack: PackId) => {
    const seed = newSeed();
    setNotice(null);
    commit(newRun({ seed, leader, pack, id: `${Date.now().toString(36)}-${seed.toString(36)}`, unlocks: unlockSnapshot(profile) }));
  };

  const finish = () => {
    clearRun(store);
    setRun(null);
  };

  // A run that ended before this build recorded results (or a reload mid-record) is recorded now.
  useEffect(() => {
    if (run?.phase.kind === 'over') updateProfile(recordRun(profile, run));
    // Only on load.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fighting = run?.phase.kind === 'fight';
  const toast = !fighting && toasts.length ? <Toast id={toasts[0]!} onClose={() => setToasts((t) => t.slice(1))} /> : null;

  if (side === 'journal') return <JournalScreen profile={profile} onBack={() => setSide(null)} />;
  if (side === 'packs') return <PacksScreen profile={profile} onBuy={(pack) => updateProfile(buyPack(profile, pack))} onBack={() => setSide(null)} />;

  if (!run)
    return (
      <>
        <StartScreen profile={profile} notice={notice} onStart={start} onOpen={setSide} onDev={onDev} onHome={onHome} />
        {toast}
      </>
    );
  const p = run.phase;

  let screen;
  if (p.kind === 'fight') {
    const { input, encounter, node } = battleFor(run);
    screen = (
      <BattleView
        key={node.id}
        input={input}
        scene={{ title: encounter.name, mechanic: encounter.mechanic, ...encounterScene(encounter) }}
        bonuses={{ you: fightBonuses(run), them: rivalBonuses(encounter), leader: run.leader }}
        // The engine's result (identical to what played) with the battle's length for the leaderboard.
        onContinue={() => dispatch({ type: 'fight_result', ...fightOutcome(run) })}
        next={{ win: node.kind === 'boss' && node.chapter === 2 && !run.endless ? 'See the ending' : node.kind === 'boss' || node.kind === 'elite' ? 'Choose a house rule' : 'Open shop', lose: 'See results' }}
        reward={
          <>
            Earned <Gold n={fightGold(run, node) + (run.pending?.payout ?? 0)} />
          </>
        }
      />
    );
  } else if (p.kind === 'prep') screen = <PrepScreen run={run} dispatch={dispatch} onFight={() => dispatch({ type: 'fight' })} />;
  else if (p.kind === 'start_mod') screen = <ModPick run={run} offer={p.offer} title="Pick a house rule" intro="It lasts the whole run. You'll earn more after elites and the first boss." onPick={(id) => dispatch({ type: 'start_mod', id })} />;
  else if (p.kind === 'mod_pick') screen = <ModPick run={run} offer={p.offer} title="Pick a new house rule" intro="It lasts the rest of the run." onPick={(id) => dispatch({ type: 'mod_pick', id })} />;
  else if (p.kind === 'pack_pick') screen = <PackPick run={run} offer={p.offer} onPick={(pack) => dispatch({ type: 'pack_pick', pack })} />;
  else if (p.kind === 'map') screen = <MapScreen run={run} dispatch={dispatch} />;
  else if (p.kind === 'event') screen = <EventScreen run={run} dispatch={dispatch} />;
  else if (p.kind === 'shop') screen = <ShopScreen run={run} dispatch={dispatch} />;
  else if (p.kind === 'victory') screen = <VictoryScreen run={run} dispatch={dispatch} />;
  else screen = <ResultScreen run={run} profile={profile} onNew={finish} onOpen={setSide} />;

  return (
    <AbandonContext.Provider value={() => dispatch({ type: 'abandon' })}>
      {screen}
      {toast}
    </AbandonContext.Provider>
  );
}

/** An achievement just earned. Tap to dismiss; it also leaves on its own. */
function Toast({ id, onClose }: { id: string; onClose: () => void }) {
  useEffect(() => {
    const t = setTimeout(onClose, 5000);
    return () => clearTimeout(t);
    // One timer per achievement; onClose always drops the first toast.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);
  const a = ACHIEVEMENT_BY_ID[id];
  if (!a) return null;
  const leader = a.leader ? LEADERS[a.leader] : undefined;
  return (
    <button className="toast" onClick={onClose} role="status">
      <small>Achievement</small>
      <strong>{a.name}</strong>
      <span>
        {a.text}.{leader && ` ${CHARACTERS[leader.leader]!.name} and ${CHARACTERS[leader.partner]!.name} can lead from your next run.`}
      </span>
    </button>
  );
}
