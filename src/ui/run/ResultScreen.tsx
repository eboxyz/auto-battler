/**
 * The end of a run: victory, defeat or giving up; Rep earned and achievements met (already recorded
 * in the profile by RunApp), floor and score, the final squad and the route taken. Also the victory
 * screen after Tian-dong, where the run ends or keeps going into endless mode.
 */
import { CHARACTERS } from '../../game/content/characters';
import { ENCOUNTERS } from '../../game/content/encounters';
import { floorOf, floorsCleared, scoreFor } from '../../game/run/endless';
import { nodeById } from '../../game/run/run';
import { LEADERS } from '../../game/content/leaders';
import { ACHIEVEMENTS, repFor, type Profile } from '../../game/profile/profile';
import { deployed, levelOf } from '../../game/run/squad';
import type { RunState } from '../../game/run/types';
import { Portrait } from '../components/Portrait';
import { BottomBar, Gold, KIND_LABEL, nodeTitle } from './common';
import { Rep } from './profileUi';
import type { Dispatch } from './RunApp';

export function ResultScreen({ run, profile, onNew, onOpen }: { run: RunState; profile: Profile; onNew: () => void; onOpen: (screen: 'journal' | 'packs') => void }) {
  const won = run.phase.kind === 'over' && run.phase.won;
  const abandoned = run.phase.kind === 'over' && !!run.phase.abandoned;
  const earnedHere = ACHIEVEMENTS.filter((a) => profile.achievements[a.id]?.run === run.id);
  const fights = run.log.filter((l) => l.won).length;
  const earned = run.log.reduce((s, l) => s + l.gold, 0);
  const lastNode = nodeById(run, run.log[run.log.length - 1]?.node ?? '');
  const rivals = (lastNode?.rival ?? (lastNode?.encounter ? ENCOUNTERS[lastNode.encounter] : undefined))?.squad.length ?? 0;
  const endless = run.phase.kind === 'over' && !!run.phase.endless;
  const mine = deployed(run).length;
  const lostFight = run.log[run.log.length - 1]?.won === false;
  const tip = lostFight && mine < rivals ? `You fought ${mine} against ${rivals}. New recruits add fighters; copies only level up ones you have.` : null;
  return (
    <main className="screen result" data-won={won}>
      <header className="result-head">
        <h1>{endless ? 'Endless run over' : won ? 'The city is yours' : abandoned ? 'Run abandoned' : 'Run over'}</h1>
        <p className="result-score">
          Floor {floorsCleared(run)} cleared · score <strong>{scoreFor(run)}</strong>
        </p>
        <p className="muted">
          {endless ? `${abandoned ? 'Ended after' : 'Stopped at'} ${lastNode ? nodeTitle(lastNode) : 'the city'}, on floor ${lastNode ? floorOf(lastNode) : floorsCleared(run)}.` : won ? 'Tian-dong is beaten.' : lastNode ? `${abandoned ? 'Ended after' : 'Stopped at'} ${nodeTitle(lastNode)}.` : ''} {fights} {fights === 1 ? 'fight' : 'fights'} won, <Gold n={earned} /> earned.
        </p>
        {tip && <p className="result-tip">{tip}</p>}
      </header>
      <section className="result-rep">
        <p>
          <Rep n={repFor(run)} label="earned" /> earned, kept for good. You have <Rep n={profile.rep} /> to spend on packs.
        </p>
        {earnedHere.length > 0 && (
          <ul className="achievements">
            {earnedHere.map((a) => {
              const l = a.leader ? LEADERS[a.leader] : undefined;
              return (
                <li key={a.id} data-got>
                  <span className="check" aria-hidden>
                    ✓
                  </span>
                  <span>
                    <strong>{a.name}</strong> {a.text}.{l && ` ${CHARACTERS[l.leader]!.name} and ${CHARACTERS[l.partner]!.name} are unlocked for your next run.`}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
        <div className="start-links">
          <button className="btn" onClick={() => onOpen('journal')}>
            Journal
          </button>
          <button className="btn" onClick={() => onOpen('packs')}>
            Packs
          </button>
        </div>
      </section>
      <h2>Your crew</h2>
      <ul className="result-squad">
        {[...run.recruits]
          .sort((a, b) => a.joined - b.joined)
          .map((r) => (
            <li key={r.charId}>
              <Portrait id={r.charId} face className="tile-face" />
              <span>{CHARACTERS[r.charId]!.name}</span>
              <span className="tile-level" data-level={levelOf(r.copies)}>
                L{levelOf(r.copies)}
              </span>
            </li>
          ))}
      </ul>
      <h2>Route</h2>
      <ol className="result-route">
        {run.log.map((l) => {
          const n = nodeById(run, l.node)!;
          return (
            <li key={l.node} data-won={l.won}>
              <span className="node-kind">{KIND_LABEL[n.kind]}</span> {nodeTitle(n)}
              {l.won === false ? ' · lost' : ''}
            </li>
          );
        })}
      </ol>
      <BottomBar>
        <button className="btn primary wide" onClick={onNew}>
          New run
        </button>
      </BottomBar>
    </main>
  );
}

/** Tian-dong is beaten: end the run here, or keep going into endless mode. */
export function VictoryScreen({ run, dispatch }: { run: RunState; dispatch: Dispatch }) {
  return (
    <main className="screen result" data-won>
      <header className="result-head">
        <h1>The city is yours</h1>
        <p className="result-score">
          Floor {floorsCleared(run)} cleared · score <strong>{scoreFor(run)}</strong>
        </p>
        <p className="muted">Tian-dong is beaten. You can end the run here, or keep going.</p>
      </header>
      <section className="result-rep">
        <p>
          <strong>Endless mode:</strong> the city keeps sending tougher crews, floor after floor, until one beats you. Each floor you clear scores its number, elites
          double and bosses triple, so the deeper you go the faster your score climbs. You keep your squad, gold and house rules, and pick a new house rule now.
        </p>
      </section>
      <BottomBar>
        <div className="victory-actions">
          <button className="btn" onClick={() => dispatch({ type: 'finish' })}>
            Start over
          </button>
          <button className="btn primary" onClick={() => dispatch({ type: 'endless' })}>
            Keep going
          </button>
        </div>
      </BottomBar>
    </main>
  );
}
