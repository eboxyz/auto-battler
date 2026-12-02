/**
 * An event: a neighbour on the street with a line or two in a speech bubble, then choices as paper
 * slips with every cost and outcome on them (docs/ui-handoff-for-claude.md). Choices that need a
 * recruit, an item or a transfer open a picker of fighters or items before confirming.
 */
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { CHARACTERS } from '../../game/content/characters';
import { ITEMS } from '../../game/content/items';
import { EVENTS, eventCtx, type EventChoice, type PickArgs } from '../../game/run/events';
import { currentNode, eventChoices, visitGold } from '../../game/run/run';
import { canCopy, levelOf } from '../../game/run/squad';
import type { Recruit, RunState } from '../../game/run/types';
import { artUrl } from '../art';
import { Portrait } from '../components/Portrait';
import { BottomBar, Gold, ItemIcon, itemLine } from './common';
import type { Dispatch } from './RunApp';
import { Figure, StreetHeader } from './street';

export function EventScreen({ run, dispatch }: { run: RunState; dispatch: Dispatch }) {
  const node = currentNode(run)!;
  const def = EVENTS[node.event!]!;
  const ctx = eventCtx(run, node);
  const host = def.host(ctx);
  const choices = eventChoices(run);
  const [chosen, setChosen] = useState<string | null>(null);
  const [args, setArgs] = useState<PickArgs>({});
  const [msg, say] = useState<string | null>(null);
  const choice = choices.find((c) => c.id === chosen);
  const ready = !!choice && !choice.blocked && pickDone(choice, args);
  const scene = artUrl('areas', node.chapter === 1 ? 'wanhua_day' : 'zhongshan_night');
  const picker = useRef<HTMLElement>(null);

  // Bring the picker into view when a choice opens one.
  useEffect(() => {
    if (choice?.pick) picker.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [choice?.id, choice?.pick]);

  return (
    <main className="screen event street">
      <StreetHeader run={run} title={def.name} />
      <section className="ev-scene" style={{ '--scene': scene ? `url(${scene})` : 'none' } as CSSProperties} aria-label={host ? CHARACTERS[host]!.name : def.name}>
        {host && (
          <span className="ev-host">
            <Portrait id={host} className="ev-host-art" />
            <span className="ev-host-name">{CHARACTERS[host]!.name}</span>
          </span>
        )}
        <p className="ev-bubble" data-solo={!host || undefined}>
          {def.text(ctx)}
        </p>
        {node.lucky && <span className="ev-lucky">Lucky day!</span>}
      </section>

      <div className="ev-choices" role="radiogroup" aria-label="Choices">
        {choices.map((c) => (
          <button
            key={c.id}
            className="ev-choice"
            role="radio"
            aria-checked={chosen === c.id}
            data-lucky={c.lucky || undefined}
            data-leave={c.id === 'leave' || undefined}
            disabled={!!c.blocked}
            onClick={() => {
              setChosen(c.id);
              setArgs({});
              say(null);
            }}
          >
            <span className="ev-choice-head">
              <strong>{c.label}</strong>
              {c.lucky && <span className="ev-ribbon">Lucky</span>}
              {c.cost > 0 ? (
                <span className="ev-cost">
                  <Gold n={c.cost} label="cost" />
                </span>
              ) : (
                c.id !== 'leave' && <span className="ev-free">Free</span>
              )}
            </span>
            <span className="ev-choice-text">{c.text}</span>
            {c.blocked && <span className="ev-why">{c.blocked}</span>}
          </button>
        ))}
      </div>
      <p className="ev-after">
        Then collect <Gold n={visitGold(run)} /> and visit the shop.
      </p>
      {choice?.pick && (
        <section className="ev-picker" ref={picker} aria-label="Pick">
          <Picker run={run} choice={choice} args={args} setArgs={setArgs} />
        </section>
      )}

      <BottomBar note={msg ? <span data-tone="warn">{msg}</span> : null}>
        <button className="btn primary wide" disabled={!ready} onClick={() => choice && say(dispatch({ type: 'event_choice', choice: choice.id, args }))}>
          {!choice ? 'Choose one' : ready ? choice.label : pickPrompt(choice, args)}
        </button>
      </BottomBar>
    </main>
  );
}

function pickDone(c: EventChoice, a: PickArgs): boolean {
  const p = c.pick;
  if (!p) return true;
  if (p.kind === 'recruit') return !!a.charId;
  if (p.kind === 'option') return !!a.option;
  if (p.kind === 'item') return a.bag !== undefined || !!a.charId;
  return !!a.from && !!a.to;
}

/** What the button asks for while a pick is incomplete. */
function pickPrompt(c: EventChoice, a: PickArgs): string {
  const p = c.pick!;
  if (p.kind === 'recruit') return 'Pick a recruit';
  if (p.kind === 'option') return 'Pick an item';
  if (p.kind === 'item') return 'Pick an item to sell';
  return a.from ? 'Pick who gains the copies' : 'Pick who leaves';
}

function Picker({ run, choice, args, setArgs }: { run: RunState; choice: EventChoice; args: PickArgs; setArgs: (a: PickArgs) => void }) {
  const p = choice.pick!;
  if (p.kind === 'option')
    return (
      <>
        <span className="sign">Pick one</span>
        <div className="ev-items">
          {p.options.map((id) => (
            <button key={id} className="ev-item" aria-pressed={args.option === id} onClick={() => setArgs({ option: id })}>
              <ItemIcon id={id} />
              <span>
                <strong data-special={!!ITEMS[id]!.special || undefined}>{ITEMS[id]!.name}</strong>
                <small>{itemLine(id)}</small>
              </span>
            </button>
          ))}
        </div>
      </>
    );
  if (p.kind === 'item')
    return (
      <>
        <span className="sign">Pick an item to sell</span>
        <div className="ev-items">
          {run.bag.map((id, i) => (
            <button key={`b${i}`} className="ev-item" aria-pressed={args.bag === i} onClick={() => setArgs({ bag: i })}>
              <ItemIcon id={id} />
              <span>
                <strong>{ITEMS[id]!.name}</strong>
                <small>In the bag</small>
              </span>
            </button>
          ))}
          {run.recruits
            .filter((r) => r.item)
            .map((r) => (
              <button key={r.charId} className="ev-item" aria-pressed={args.charId === r.charId} onClick={() => setArgs({ charId: r.charId })}>
                <ItemIcon id={r.item!} />
                <span>
                  <strong>{ITEMS[r.item!]!.name}</strong>
                  <small>Held by {CHARACTERS[r.charId]!.name}</small>
                </span>
              </button>
            ))}
        </div>
      </>
    );
  if (p.kind === 'recruit')
    return (
      <>
        <span className="sign">Pick a recruit</span>
        <RecruitRow run={run} ok={p.ok} value={args.charId} onPick={(id) => setArgs({ charId: id })} />
      </>
    );
  return (
    <>
      <span className="sign">Who leaves?</span>
      <RecruitRow run={run} ok={(id) => id !== args.to} value={args.from} onPick={(id) => setArgs({ ...args, from: id })} />
      <span className="sign">Who gains their copies?</span>
      <RecruitRow
        run={run}
        ok={(id) => {
          const r = run.recruits.find((x) => x.charId === id);
          return id !== args.from && !!r && canCopy(r);
        }}
        value={args.to}
        onPick={(id) => setArgs({ ...args, to: id })}
      />
    </>
  );
}

/** The crew standing on the pavement, to pick one. */
function RecruitRow({ run, ok, value, onPick }: { run: RunState; ok: (id: string) => boolean; value?: string; onPick: (id: string) => void }) {
  const crew = [...run.recruits].sort((a: Recruit, b: Recruit) => a.joined - b.joined);
  return (
    <div className="ev-crew">
      {crew.map((r) => {
        const lv = levelOf(r.copies);
        const can = ok(r.charId);
        return (
          <button
            key={r.charId}
            className="spot"
            data-filled="true"
            data-selected={value === r.charId || undefined}
            data-target={can ? undefined : 'false'}
            aria-pressed={value === r.charId}
            aria-label={`${CHARACTERS[r.charId]!.name}, level ${lv}, ${r.copies} ${r.copies === 1 ? 'copy' : 'copies'}`}
            disabled={!can}
            onClick={() => onPick(r.charId)}
          >
            <span className="spot-fig">
              <Figure id={r.charId} />
              <span className="fig-level" data-level={lv} aria-hidden>
                Lv{lv}
              </span>
            </span>
            <span className="plate" aria-hidden />
            <span className="ev-crew-name">{CHARACTERS[r.charId]!.name}</span>
          </button>
        );
      })}
    </div>
  );
}
