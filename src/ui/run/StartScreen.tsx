/**
 * A new run (Codex's studies: art/previews/ui/start-first-run.png and start-faction-selected.png).
 * The opening crew stands on the street; picking a faction fills the third spot with its starter.
 * The leader's perk and first-shop gold sit together, and "Change leader" opens a picker that also
 * lists locked leaders and how to earn them. Locked packs live under Unlock packs. Starting goes on
 * to the house-rule pick, then the opening fight.
 */
import { useEffect, useRef, useState } from 'react';
import { CHARACTERS } from '../../game/content/characters';
import { LEADERS, type LeaderDef } from '../../game/content/leaders';
import { PACK_PRICES, PACKS } from '../../game/content/packs';
import type { PackId } from '../../game/content/types';
import { ACHIEVEMENTS, unlockSnapshot, type Profile } from '../../game/profile/profile';
import { artUrl } from '../art';
import { BottomBar, Gold } from './common';
import { Rep } from './profileUi';
import { Figure } from './street';
import './start.css';

const name = (id: string) => CHARACTERS[id]!.name;

export function StartScreen({
  profile,
  notice,
  onStart,
  onOpen,
  onDev,
  onHome,
}: {
  profile: Profile;
  notice: string | null;
  onStart: (leader: string, pack: PackId) => void;
  onOpen: (screen: 'journal' | 'packs') => void;
  onDev?: (tab: 'lab' | 'roster') => void;
  onHome?: () => void;
}) {
  const unlocks = unlockSnapshot(profile);
  const [leaderId, setLeader] = useState(unlocks.leaders[unlocks.leaders.length - 1]!);
  const [pack, setPack] = useState<PackId | null>(null);
  const [picking, setPicking] = useState(false);
  const leader = LEADERS[leaderId]!;
  const starter = pack ? PACKS[pack].starter : undefined;
  const forSale = (Object.keys(PACK_PRICES) as PackId[]).filter((p) => !unlocks.packs.includes(p));
  const street = artUrl('areas', 'wanhua_day') ?? artUrl('areas_px', 'wanhua_day');

  return (
    <main className="screen start street">
      <nav className="start-bar" aria-label="Profile">
        {onHome && (
          <button className="btn" onClick={onHome} aria-label="Back to the modes">
            <span aria-hidden>‹</span>
          </button>
        )}
        <button className="btn" onClick={() => onOpen('journal')}>
          Journal
        </button>
        <button className="btn" onClick={() => onOpen('packs')}>
          Unlock packs{forSale.length > 0 && <span className="badge">{forSale.length}</span>}
        </button>
        <span className="start-rep">
          <Rep n={profile.rep} />
        </span>
      </nav>

      <section className="start-stage" style={{ ['--street' as string]: street ? `url(${street})` : 'none' }} aria-label="Your opening crew">
        <h1 className="start-title">Taipei Battler</h1>
        <LeaderButton onOpen={() => setPicking(true)} picking={picking} />
        <div className="start-spots">
          <Spot id={leader.leader} />
          <Spot id={leader.partner} />
          <Spot id={starter} label="Pack recruit" />
        </div>
      </section>

      <div className="start-perk">
        <div>
          <strong>
            {name(leader.leader)} &amp; {name(leader.partner)}
          </strong>
          <small>
            {leader.perk.name}: {leader.perk.text}
          </small>
        </div>
        <span className="start-gold">
          <Gold n={leader.openingGold} /> at first shop
        </span>
      </div>

      {notice && <p className="start-notice">{notice}</p>}

      <h2 className="start-h2">Choose a faction</h2>
      <div className="factions" role="radiogroup" aria-label="First faction">
        {unlocks.packs.map((p) => (
          <FactionRow key={p} pack={p} picked={pack === p} onPick={() => setPack(p)} />
        ))}
      </div>

      {onDev && (
        <p className="dev-links">
          Dev: <button onClick={() => onDev('lab')}>Battle lab</button> · <button onClick={() => onDev('roster')}>Roster</button>
        </p>
      )}

      <BottomBar
        note={
          <span className="start-next">
            <strong>{starter ? `${name(starter)} joins as your third fighter.` : 'Each faction brings a third starting fighter.'}</strong> Next: choose a house rule, then fight.
          </span>
        }
      >
        <button className="btn primary wide" disabled={!pack} onClick={() => pack && onStart(leaderId, pack)}>
          {pack ? 'Choose a house rule' : 'Choose a faction to continue'}
        </button>
      </BottomBar>

      {picking && <LeaderPicker profile={profile} current={leaderId} onPick={setLeader} onClose={() => setPicking(false)} />}
    </main>
  );
}

/** "Change leader" keeps focus: the picker returns it here when it closes. */
function LeaderButton({ onOpen, picking }: { onOpen: () => void; picking: boolean }) {
  const ref = useRef<HTMLButtonElement>(null);
  const was = useRef(picking);
  useEffect(() => {
    if (was.current && !picking) ref.current?.focus();
    was.current = picking;
  }, [picking]);
  return (
    <button ref={ref} className="btn start-leaders" aria-haspopup="dialog" aria-expanded={picking} onClick={onOpen}>
      Change leader
    </button>
  );
}

/** A fighter on their plate with a name tag, or an empty plate waiting for the faction's recruit. */
function Spot({ id, label }: { id?: string; label?: string }) {
  return (
    <div className="spot start-spot" data-filled={!!id}>
      <span className="spot-fig">{id ? <Figure id={id} /> : <span className="spot-plus" aria-hidden>+</span>}</span>
      <span className="plate" aria-hidden />
      <span className="start-tag">{id ? name(id) : label}</span>
    </div>
  );
}

function FactionRow({ pack, picked, onPick }: { pack: PackId; picked: boolean; onPick: () => void }) {
  const p = PACKS[pack];
  const crest = artUrl('crests', pack);
  return (
    <button className="faction" role="radio" aria-checked={picked} onClick={onPick} style={{ ['--c1' as string]: p.colors[0] }}>
      <span className="faction-crest">{crest ? <img src={crest} alt="" /> : <span aria-hidden>{p.crest.slice(0, 1)}</span>}</span>
      <span className="faction-text">
        <strong>{p.name}</strong>
        <small>{p.theme}</small>
      </span>
      <span className="faction-radio" aria-hidden />
    </button>
  );
}

/** Every leader: unlocked ones to pick, locked ones with what earns them. */
function LeaderPicker({ profile, current, onPick, onClose }: { profile: Profile; current: string; onPick: (id: string) => void; onClose: () => void }) {
  const unlocked = unlockSnapshot(profile).leaders;
  const close = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    close.current?.focus();
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [onClose]);
  return (
    <div className="leader-scrim" onClick={onClose}>
      <section className="leader-sheet" role="dialog" aria-modal="true" aria-label="Choose a leader" onClick={(e) => e.stopPropagation()}>
        <header className="leader-sheet-head">
          <h2>Leaders</h2>
          <button ref={close} className="btn" onClick={onClose}>
            Close
          </button>
        </header>
        <div className="leader-list" role="radiogroup" aria-label="Leader">
          {Object.values(LEADERS).map((l) => (
            <LeaderCard
              key={l.id}
              leader={l}
              locked={!unlocked.includes(l.id)}
              picked={current === l.id}
              onPick={() => {
                onPick(l.id);
                onClose();
              }}
            />
          ))}
        </div>
      </section>
    </div>
  );
}

function LeaderCard({ leader, locked, picked, onPick }: { leader: LeaderDef; locked: boolean; picked: boolean; onPick: () => void }) {
  const how = ACHIEVEMENTS.find((a) => a.leader === leader.id);
  return (
    <button className="leader-card" role="radio" aria-checked={picked} disabled={locked} onClick={onPick}>
      <span className="leader-figs" aria-hidden>
        <Figure id={leader.leader} />
        <Figure id={leader.partner} />
      </span>
      <span className="leader-card-text">
        <strong>
          {name(leader.leader)} &amp; {name(leader.partner)}
        </strong>
        {locked ? (
          <span className="leader-lock">Locked. {how ? `${how.text} to unlock` : 'Not available yet'}.</span>
        ) : (
          <>
            <span>{leader.blurb}</span>
            <span>
              <b>{leader.perk.name}:</b> {leader.perk.text}. <Gold n={leader.openingGold} /> at first shop.
            </span>
          </>
        )}
      </span>
    </button>
  );
}
