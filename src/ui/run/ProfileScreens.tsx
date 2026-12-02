/**
 * Between runs: the collection journal (records, achievements, business cards for every recruit
 * and boss, pack pairings) and the pack shop where Rep buys known packs (docs/design.md §8).
 */
import { useState } from 'react';
import { CHARACTERS } from '../../game/content/characters';
import { ENCOUNTERS } from '../../game/content/encounters';
import { PACK_PRICES, PACKS, packMembers } from '../../game/content/packs';
import type { PackId } from '../../game/content/types';
import { ACHIEVEMENTS, packProblem, pairKey, unlockSnapshot, type Profile } from '../../game/profile/profile';
import { Portrait } from '../components/Portrait';
import { BottomBar } from './common';
import { Rep } from './profileUi';
import { PackCard } from './Picks';

function Head({ title, profile, onBack }: { title: string; profile: Profile; onBack: () => void }) {
  return (
    <header className="hud">
      <div className="hud-row">
        <button className="btn back" onClick={onBack} aria-label="Back">
          ‹ Back
        </button>
        <div className="hud-where">
          <strong>{title}</strong>
        </div>
        <Rep n={profile.rep} />
      </div>
    </header>
  );
}

/* ---------- Packs ---------- */

export function PacksScreen({ profile, onBuy, onBack }: { profile: Profile; onBuy: (pack: PackId) => void; onBack: () => void }) {
  const [confirm, setConfirm] = useState<PackId | null>(null);
  const [bought, setBought] = useState<PackId | null>(null);
  const packs = Object.keys(PACK_PRICES) as PackId[];
  return (
    <main className="screen packs">
      <Head title="Packs" profile={profile} onBack={onBack} />
      <p className="intro">Rep comes from every node you clear, and most from bosses. You keep it when a run ends. Spend it on packs: you see exactly who's in them.</p>
      <div className="choices">
        {packs.map((p) => {
          const owned = profile.unlocked.packs.includes(p);
          const problem = packProblem(profile, p);
          return (
            <div key={p} className="pack-offer">
              <PackCard pack={p} picked={false} onPick={() => undefined} />
              <div className="pack-offer-row">
                {owned ? (
                  <span className="muted">{bought === p ? 'Unlocked for your next run.' : 'Unlocked.'}</span>
                ) : confirm === p ? (
                  <>
                    <span>Spend {PACK_PRICES[p]} Rep?</span>
                    <button className="btn" onClick={() => setConfirm(null)}>
                      Not yet
                    </button>
                    <button
                      className="btn primary"
                      onClick={() => {
                        onBuy(p);
                        setBought(p);
                        setConfirm(null);
                      }}
                    >
                      Unlock
                    </button>
                  </>
                ) : (
                  <>
                    <button className="btn primary" disabled={!!problem} onClick={() => setConfirm(p)}>
                      Unlock · <Rep n={PACK_PRICES[p]!} />
                    </button>
                    {problem && <span className="panel-why">{problem}</span>}
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>
      <p className="muted small">More packs and leaders come later.</p>
      <BottomBar>
        <button className="btn primary wide" onClick={onBack}>
          Done
        </button>
      </BottomBar>
    </main>
  );
}

/* ---------- Journal ---------- */

/** Packs whose recruits appear in the journal: the core roster and every pack that can be played. */
const JOURNAL_PACKS: PackId[] = ['core', 'miaokou', 'molong', 'yuejian', 'jintangchi'];
const BOSSES = Object.values(ENCOUNTERS).filter((e) => e.kind === 'boss');

export function JournalScreen({ profile, onBack }: { profile: Profile; onBack: () => void }) {
  const r = profile.records;
  const packs = unlockSnapshot(profile).packs;
  const pairs = packs.flatMap((a, i) => packs.slice(i + 1).map((b) => [a, b] as const));
  const met = JOURNAL_PACKS.flatMap(packMembers).filter((id) => profile.journal.recruits[id]).length;
  const total = JOURNAL_PACKS.flatMap(packMembers).length;
  return (
    <main className="screen journal">
      <Head title="Journal" profile={profile} onBack={onBack} />

      <section className="records" aria-label="Records">
        <div>
          <strong>{r.runs}</strong>
          <small>Runs</small>
        </div>
        <div>
          <strong>{r.wins}</strong>
          <small>Wins</small>
        </div>
        <div>
          <strong>{r.mostCleared}/10</strong>
          <small>Furthest</small>
        </div>
        <div>
          <strong>{r.mostRep}</strong>
          <small>Best Rep</small>
        </div>
      </section>

      <h2>Achievements</h2>
      <ul className="achievements">
        {ACHIEVEMENTS.map((a) => {
          const got = profile.achievements[a.id];
          return (
            <li key={a.id} data-got={!!got}>
              <span className="check" aria-hidden>
                {got ? '✓' : ''}
              </span>
              <span>
                <strong>{a.name}</strong> {a.text}.{a.leader && ' Unlocks a leader.'}
              </span>
            </li>
          );
        })}
      </ul>

      <h2>
        Recruits <small className="muted">{met} of {total} met</small>
      </h2>
      {JOURNAL_PACKS.map((pack) => (
        <section key={pack} className="card-pack">
          <h3>{PACKS[pack].name}</h3>
          <div className="cards">
            {packMembers(pack).map((id) => (
              <RecruitCard key={id} id={id} profile={profile} />
            ))}
          </div>
        </section>
      ))}

      <h2>Bosses</h2>
      <div className="cards">
        {BOSSES.map((e) => {
          const n = profile.journal.bosses[e.id] ?? 0;
          const face = e.squad.find((u) => u.row === 'back' && CHARACTERS[u.charId]!.name === e.name)?.charId ?? e.squad[0]!.charId;
          return (
            <div key={e.id} className="biz-card" data-met={n > 0}>
              <Portrait id={face} className="biz-portrait" />
              <div className="biz-body">
                <span className="biz-name">{e.name}</span>
                <span className="biz-role">Chapter {e.chapter} boss</span>
                <span className="biz-note">{n ? `Beaten ${n === 1 ? 'once' : `${n} times`}` : 'Not beaten yet'}</span>
              </div>
            </div>
          );
        })}
      </div>

      <h2>Pack pairings</h2>
      <ul className="pairs">
        {pairs.map(([a, b]) => {
          const e = profile.journal.pairs[pairKey(a, b)];
          return (
            <li key={`${a}${b}`} data-met={!!e}>
              <span>
                {PACKS[a].name.split(' ')[0]} + {PACKS[b].name.split(' ')[0]}
              </span>
              <span className="muted">{e ? `${e.runs} ${e.runs === 1 ? 'run' : 'runs'}, ${e.wins} ${e.wins === 1 ? 'win' : 'wins'}` : 'Not tried'}</span>
            </li>
          );
        })}
      </ul>

      <BottomBar>
        <button className="btn primary wide" onClick={onBack}>
          Done
        </button>
      </BottomBar>
    </main>
  );
}

/** A business card: portrait, name, role and what you've done together. Unmet recruits are greyed. */
function RecruitCard({ id, profile }: { id: string; profile: Profile }) {
  const d = CHARACTERS[id]!;
  const e = profile.journal.recruits[id];
  return (
    <div className="biz-card" data-met={!!e} style={{ ['--c1' as string]: PACKS[d.pack].colors[0] }}>
      <Portrait id={id} className="biz-portrait" />
      <div className="biz-body">
        <span className="biz-name">
          {d.name} <span className="zh">{d.nameZh}</span>
        </span>
        <span className="biz-role">{d.role}</span>
        <span className="biz-note">{e ? `${e.runs} ${e.runs === 1 ? 'run' : 'runs'} · ${e.wins} ${e.wins === 1 ? 'win' : 'wins'} · best L${e.best}` : 'Not met yet'}</span>
      </div>
    </div>
  );
}
