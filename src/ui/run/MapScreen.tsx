/**
 * The chapter map: the route drawn over the district, from where you stand (bottom) to the boss
 * (top), forking and rejoining. Every stop can be tapped to read its handbill; only the next
 * choices can be picked, and "Go to …" commits (docs/ui-handoff-for-claude.md: the tap that
 * inspects and the tap that commits stay distinct). Node types, fight themes, elite rules and the
 * boss show before you commit; events stay a surprise.
 */
import { useState, type CSSProperties } from 'react';
import { ENCOUNTERS, rivalMods } from '../../game/content/encounters';
import { fightGold, options, visitGold } from '../../game/run/run';
import type { MapNode, RunState } from '../../game/run/types';
import { artUrl } from '../art';
import { BottomBar, Gold, KIND_LABEL, nodeTitle } from './common';
import { NodeIcon } from './nodeIcons';
import type { Dispatch } from './RunApp';
import { placeArt, progressLabel, runPlace, StreetHeader } from './street';

/** Where a stop sits on the map, in percent of the route field: steps run bottom to top, forks at 35% and 65% (Codex's map studies). */
function nodePos(step: number, index: number, count: number, steps: number) {
  const x = count === 1 ? 50 : index === 0 ? 35 : 65;
  const y = 92 - (step * 84) / Math.max(1, steps - 1);
  return { x, y };
}

/** Codex's purpose-built chapter map when it has been imported, else the district art. */
function mapArt(run: RunState): { url: string | null; built: boolean } {
  const built = artUrl('scenes', run.chapter === 1 ? 'map_wanhua' : 'map_zhongshan');
  return built ? { url: built, built: true } : { url: placeArt(run), built: false };
}

type State = 'done' | 'skipped' | 'here' | 'choice' | 'later';

export function MapScreen({ run, dispatch }: { run: RunState; dispatch: Dispatch }) {
  const choices = options(run);
  const [picked, setPicked] = useState<string | null>(choices.length === 1 ? choices[0]!.id : null);
  const [inspected, setInspected] = useState<string | null>(null);
  const chapter = run.map[run.chapter - 1]!;
  const { name, night } = runPlace(run);
  const art = mapArt(run);
  const here = [...run.path].reverse().find((id) => chapter.flat().some((n) => n.id === id));
  const chosen = picked ? choices.find((n) => n.id === picked) : undefined;
  const shown = chapter.flat().find((n) => n.id === (inspected ?? picked)) ?? null;

  const stateOf = (n: MapNode): State => {
    if (n.id === here) return 'here';
    if (n.step < run.step) return run.path.includes(n.id) ? 'done' : 'skipped';
    if (n.step === run.step) return 'choice';
    return 'later';
  };
  const tap = (n: MapNode) => {
    if (stateOf(n) === 'choice') {
      setPicked(n.id);
      setInspected(null);
    } else setInspected(inspected === n.id ? null : n.id);
  };

  // Lines between consecutive steps; the walked path and the next leg are drawn brighter.
  const lines: { key: string; a: { x: number; y: number }; b: { x: number; y: number }; kind: 'walked' | 'next' | 'later' }[] = [];
  chapter.forEach((step, s) => {
    const next = chapter[s + 1];
    if (!next) return;
    step.forEach((a, i) =>
      next.forEach((b, j) => {
        const walked = run.path.includes(a.id) && run.path.includes(b.id);
        const nextLeg = (a.id === here || (!here && s === 0 && run.step === 0)) && b.step === run.step;
        lines.push({ key: `${a.id}-${b.id}`, a: nodePos(s, i, step.length, chapter.length), b: nodePos(s + 1, j, next.length, chapter.length), kind: walked ? 'walked' : nextLeg ? 'next' : 'later' });
      }),
    );
  });

  return (
    <main className="screen map street" style={{ '--backdrop': art.url ? `url(${art.url})` : 'none' } as CSSProperties}>
      <StreetHeader run={run} title={`${name} District`} tag={`${progressLabel(run)} · ${night ? 'Night' : 'Day'}`} />
      <section className="route-map" data-built={art.built || undefined} aria-label={`Chapter ${run.chapter} route`}>
        <div className="route-field">
          <svg className="route-lines" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
            {lines.map((l) => (
              <g key={l.key} data-kind={l.kind}>
                <line className="route-edge" x1={l.a.x} y1={l.a.y} x2={l.b.x} y2={l.b.y} vectorEffect="non-scaling-stroke" />
                <line className="route-road" x1={l.a.x} y1={l.a.y} x2={l.b.x} y2={l.b.y} vectorEffect="non-scaling-stroke" />
              </g>
            ))}
          </svg>
          {chapter.map((step, s) =>
            step.map((n, i) => {
              const { x, y } = nodePos(s, i, step.length, chapter.length);
              const state = stateOf(n);
              const boss = n.kind === 'boss' ? (n.rival ?? (n.encounter ? ENCOUNTERS[n.encounter] : undefined))?.name ?? null : null;
              // Labels only where they help: you, your next choices, and the boss's name.
              const label = state === 'here' ? 'You are here' : (boss ?? (state === 'choice' ? KIND_LABEL[n.kind] : null));
              return (
                <div key={n.id} className="stop" data-kind={n.kind} data-state={state} data-picked={n.id === picked || undefined} style={{ left: `${x}%`, top: `${y}%` }}>
                  <button
                    className="stop-mark"
                    aria-pressed={n.id === picked}
                    data-inspected={n.id === inspected || undefined}
                    aria-label={`Step ${s + 1}: ${KIND_LABEL[n.kind]}, ${nodeTitle(n)}${state === 'here' ? ', you are here' : state === 'choice' ? ', you can go here next' : state === 'done' ? ', done' : state === 'skipped' ? ', not taken' : ''}`}
                    onClick={() => tap(n)}
                  >
                    <NodeIcon kind={state === 'here' ? 'scooter' : n.kind} />
                  </button>
                  {label && (
                    <span className="stop-label" aria-hidden>
                      {label}
                    </span>
                  )}
                </div>
              );
            }),
          )}
        </div>
      </section>

      <BottomBar note={shown ? <Handbill run={run} n={shown} state={stateOf(shown)} /> : <span>Pick where to go next. You can’t turn back.</span>}>
        <button className="btn primary wide" disabled={!chosen} onClick={() => chosen && dispatch({ type: 'choose_node', node: chosen.id })}>
          {chosen ? `Go to ${nodeTitle(chosen)}` : 'Choose a stop'}
        </button>
      </BottomBar>
    </main>
  );
}

/** The paper handbill for a stop: what it is, its threat or trade, and its reward. */
function Handbill({ run, n, state }: { run: RunState; n: MapNode; state: State }) {
  // Endless fights carry their generated rivals (with extra rules and a depth boost) on the node.
  const enc = n.rival ?? (n.encounter ? ENCOUNTERS[n.encounter] : undefined);
  const when = state === 'choice' ? 'Next stop' : state === 'later' ? `Step ${n.step + 1} of 5` : state === 'skipped' ? 'Not taken' : 'Done';
  let text: string;
  let reward;
  if (enc) {
    text = enc.mechanic;
    reward = (
      <>
        Win <Gold n={fightGold(run, n)} />
        {n.kind === 'elite' && ' + a house rule'}
        {n.kind === 'boss' && n.chapter === 1 && ' + a house rule and a second pack'}
      </>
    );
  } else if (n.kind === 'market') {
    text = 'Cheap recruits from one pack, and special items for sale.';
    reward = (
      <>
        <Gold n={visitGold(run)} /> on arrival
      </>
    );
  } else {
    text = 'Someone in the neighbourhood has an offer. Sometimes a very good one.';
    reward = (
      <>
        <Gold n={visitGold(run)} /> + the offer
      </>
    );
  }
  return (
    <span className="handbill" data-kind={n.kind}>
      <span className="handbill-when">
        {when} · {KIND_LABEL[n.kind]}
      </span>
      <span className="handbill-head">
        <strong>{nodeTitle(n)}</strong>
        <span className="handbill-reward">{reward}</span>
      </span>
      <span className="handbill-text">{text}</span>
      {enc &&
        rivalMods(enc).map((m) => (
          <span key={m.id} className="handbill-rule">
            Their rule: {m.name}. {m.text}.
          </span>
        ))}
    </span>
  );
}
