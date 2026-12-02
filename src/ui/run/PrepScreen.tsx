/**
 * Before a fight: one board with the rivals above (their back row, then their front row) and your
 * crew below (front, back, then reserve and bag), so the two front rows meet in the middle as they
 * do on the stage. Formation and equipment change freely; Start fight stays at the bottom.
 */
import { CHARACTERS } from '../../game/content/characters';
import { ITEMS } from '../../game/content/items';
import { rivalMods } from '../../game/content/encounters';
import type { Row } from '../../game/content/types';
import { battleFor, fightGold, fightProblem } from '../../game/run/run';
import { deployed } from '../../game/run/squad';
import type { RunState } from '../../game/run/types';
import { Portrait } from '../components/Portrait';
import { BottomBar, Gold, Hud, ItemIcon, ItemName, KIND_LABEL, Sheet, itemLine } from './common';
import { BonusBar } from './Plans';
import type { Dispatch } from './RunApp';
import { boardSheet, NoteLine, skillText, SquadBoard, useBoard, type Board } from './SquadBoard';

type Rival = ReturnType<typeof battleFor>['encounter']['squad'][number] & { i: number };

export function PrepScreen({ run, dispatch, onFight }: { run: RunState; dispatch: Dispatch; onFight: () => void }) {
  const b = useBoard(run, dispatch);
  const { encounter, node } = battleFor(run);
  const problem = fightProblem(run);
  const rivals: Rival[] = encounter.squad.map((u, i) => ({ ...u, i }));
  const fighting = deployed(run).filter((r) => r.charId !== run.pending?.sitOut).length;
  const benched = run.recruits.some((r) => r.slot.zone === 'reserve') && deployed(run).length < 5;
  const hint = benched ? 'Someone in reserve could fight: tap them, then Move.' : fighting < encounter.squad.length ? `Outnumbered ${fighting} to ${encounter.squad.length}.` : null;
  const sheet = boardSheet(b, false) ?? (b.sel?.kind === 'rival' ? <RivalSheet key={b.sel.i} b={b} u={rivals[b.sel.i]!} /> : null);

  const row = (r: Row) => {
    const list = rivals.filter((u) => u.row === r);
    return [0, 1, 2].map((k) => (list[k] ? <RivalTile key={list[k]!.i} b={b} u={list[k]!} /> : <div key={`e${k}`} className="slot rival-gap" aria-hidden />));
  };

  return (
    <main className="screen prep">
      <Hud run={run} title={`${KIND_LABEL[node.kind]}: ${encounter.name}`} />
      <div className="brief">
        <p>{encounter.mechanic}</p>
        <span className="brief-reward">
          Win <Gold n={fightGold(run, node)} />
        </span>
      </div>
      {rivalMods(encounter).map((m) => (
        <p key={m.id} className="intro rule">
          <b>Their rule: {m.name}.</b> {m.text}.
        </p>
      ))}
      {run.pending && <p className="intro pending">Lined up: {run.pending.label}.</p>}

      <section className="side rivals" aria-label="Rival squad">
        <h3 className="board-label">Their back row</h3>
        {row('back')}
        <h3 className="board-label">Their front row</h3>
        {row('front')}
      </section>
      <div className="side mine">
        <BonusBar b={b} />
        <SquadBoard b={b} />
      </div>

      <BottomBar note={b.note ? <NoteLine note={b.note} /> : (problem ?? (sheet ? null : hint))} sheet={sheet}>
        <button className="btn primary wide" disabled={!!problem} onClick={onFight}>
          Start fight
        </button>
      </BottomBar>
    </main>
  );
}

function RivalTile({ b, u }: { b: Board; u: Rival }) {
  const def = CHARACTERS[u.charId]!;
  const selected = b.sel?.kind === 'rival' && b.sel.i === u.i;
  return (
    <button
      className="slot"
      data-filled="true"
      data-selected={selected || undefined}
      aria-pressed={selected}
      aria-label={`${def.name}, level ${u.level}${u.item ? `, carries ${ITEMS[u.item]!.name}` : ''}`}
      onClick={() => b.toggle({ kind: 'rival', i: u.i })}
    >
      <span className="tile-avatar">
        <Portrait id={u.charId} face className="tile-face" />
        <span className="tile-level" data-level={u.level}>
          Lv {u.level}
        </span>
      </span>
      <span className="tile-name">{def.name}</span>
      {u.item && <ItemIcon id={u.item} className="tile-item" />}
    </button>
  );
}

function RivalSheet({ b, u }: { b: Board; u: Rival }) {
  const def = CHARACTERS[u.charId]!;
  return (
    <Sheet
      label={def.name}
      onClose={b.close}
      head={
        <>
          <Portrait id={u.charId} face className="sheet-face" />
          <span>
            <strong>{def.name}</strong>
            <small>
              Rival · Lv {u.level} {def.role.toLowerCase()} · {u.row} row
            </small>
          </span>
        </>
      }
    >
      <p className="sheet-text">{skillText(u.charId, u.level)}</p>
      {u.item && (
        <p className="sheet-text">
          <ItemName id={u.item} /> {itemLine(u.item)}
        </p>
      )}
    </Sheet>
  );
}
