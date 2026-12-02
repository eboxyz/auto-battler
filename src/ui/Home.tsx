/** Where the game opens: pick a mode, or carry on with a run in progress. */
import { useState } from 'react';
import { loadProfile, loadRun, browserStore } from '../game/profile/save';
import { unlockSnapshot } from '../game/profile/profile';
import { playRounds } from '../game/rounds/bot';
import { newRounds } from '../game/rounds/rounds';
import { ROUNDS } from '../game/rounds/rivals';
import { loadRounds } from '../game/rounds/save';
import type { RoundsRun } from '../game/rounds/types';
import { artUrl } from './art';
import { RoundsApp, startRounds } from './rounds/RoundsApp';
import { RunApp } from './run/RunApp';
import { Figure } from './run/street';

type Where = 'home' | 'street' | 'rounds';

/** Dev only: `?rounds=<seed>/<build>/<round>` plays ahead with the build bot. Never saved. */
function devRounds(): RoundsRun | null {
  if (!import.meta.env.DEV) return null;
  const [seed, build, round = '1'] = new URLSearchParams(location.search).get('rounds')?.split('/') ?? [];
  if (!seed || !build) return null;
  const want = Number(round);
  return playRounds({ ...newRounds({ seed: Number(seed), packs: ['miaokou', 'molong', 'yuejian'] }), health: 20 }, { kind: 'build', build }, (r) => r.round >= want && r.phase.kind !== 'fight');
}

export function Home({ onDev }: { onDev?: (tab: 'lab' | 'roster') => void }) {
  const [dev] = useState(devRounds);
  const [store] = useState(() => (dev ? null : browserStore()));
  const [where, setWhere] = useState<Where>(dev ? 'rounds' : import.meta.env.DEV && new URLSearchParams(location.search).has('run') ? 'street' : 'home');
  const [run, setRun] = useState<RoundsRun | null>(dev);
  const packs = unlockSnapshot(loadProfile(store).value).packs;

  if (where === 'street') return <RunApp onDev={onDev} onHome={() => setWhere('home')} />;
  if (where === 'rounds' && run) return <RoundsApp initial={run} packs={packs} store={store} onMenu={() => setWhere('home')} />;

  const saved = loadRounds(store);
  const street = loadRun(store).value;
  const bg = artUrl('areas', 'wanhua_day');
  return (
    <main className="screen street home" style={{ ['--street' as string]: bg ? `url(${bg})` : 'none' }}>
      <h1>Taipei Battler</h1>
      <button
        className="home-card"
        data-main
        onClick={() => {
          setRun(saved ?? startRounds(packs));
          setWhere('rounds');
        }}
      >
        <span className="home-figs" aria-hidden>
          <Figure id="kun_bo" />
          <span className="home-big">
            <Figure id="hai_shu" />
          </span>
          <Figure id="a_gan" />
        </span>
        <em>New</em>
        <strong>Build a monster</strong>
        <span>Twelve rounds, three bosses. Pick a star, stack them with items, and watch them grow. 10–15 minutes.</span>
        <b>{saved ? `Carry on: round ${saved.round} of ${ROUNDS}` : 'Play'}</b>
      </button>
      <button className="home-card" onClick={() => setWhere('street')}>
        <strong>Street run</strong>
        <span>The original: a branching map, two chapters, then endless.</span>
        <b>{street && street.phase.kind !== 'over' ? 'Carry on' : 'Play'}</b>
      </button>
    </main>
  );
}
