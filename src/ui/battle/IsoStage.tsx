/**
 * The battle stage: an isometric street diorama. Rivals stand up-right, your squad down-left,
 * each side in a front and a back row. Fighters are their 64 px sprite when one exists
 * (art/SPRITES.md), otherwise a portrait standee. Presentation only: positions come from the
 * units, motion from event times. Adapted from Taipei 2004's Turf War stage.
 */
import type { CSSProperties } from 'react';
import { has, type Unit } from '../../game/battle/engine';
import { CHARACTERS } from '../../game/content/characters';
import { PACKS } from '../../game/content/packs';
import type { Row } from '../../game/content/types';
import { artUrl } from '../art';
import { Portrait } from '../components/Portrait';
import './iso.css';

/** Logical stage size. Everything is laid out in these units and scaled to the stage's width. */
const W = 390;
const H = 440;
/** 2:1 iso tiles on an 8×8 grid, top corner of tile (0, 0) at (CX, TOP). */
const TW = 56;
const TH = 28;
const GRID = 8;
const CX = 195;
const TOP = 140;

/** Which grid row (j) each battle row stands on. Rivals at the far (up-right) end. */
const ROW_J: Record<'you' | 'them', Record<Row, number>> = {
  them: { back: 1, front: 2.5 },
  you: { front: 4.5, back: 6 },
};

/** Motion lengths at 2× speed; slower at 1× (see `pace`). */
const LUNGE_MS = 1040;
const HIT_MS = 880;
/** The bright flash is only the first part of a hit; the knock-back runs the whole time. */
const FLASH_SHARE = 0.35;
const KO_MS = 1300;
const DROP_MS = 960;
const BOB_MS = 900;

/** Scales motion with battle speed: ×1.4 at 1×, ×1 at 2×, ×0.7 at 4×. */
export function pace(speed: number): number {
  return Math.min(1.5, Math.max(0.5, Math.sqrt(2 / Math.max(0.25, speed))));
}

/** How long a knocked-out helper stays on the board, so the tip-over can finish. */
export function koShowMs(speed: number): number {
  return KO_MS * pace(speed) + 250;
}

/** How long one dash lasts. Quick attackers swing more often than this, so a new dash waits for the last. */
export function lungeLength(speed: number): number {
  return LUNGE_MS * pace(speed);
}

export interface StageAnim {
  lunge: number;
  hit: number;
  ko?: number;
  /** Who the last attack was aimed at, so the attacker dashes toward them. */
  target?: number;
  /** Who the last hit came from, so the knock-back points away from them. */
  from?: number | null;
  /** When a helper arrived or a recruit was revived, so it drops in. */
  spawn?: number;
}

export interface StageFloat {
  id: number;
  uid: number;
  text: string;
  kind: 'dmg' | 'skill' | 'heal' | 'shield' | 'status';
  born: number;
}

interface Pt {
  x: number;
  y: number;
}

/** Logical px → a length that scales with the stage (the stage is a size container). */
const cq = (px: number) => `${((px * 100) / W).toFixed(3)}cqw`;

const still = typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

const tile = (i: number, j: number): Pt => ({ x: CX + (i - j) * (TW / 2), y: TOP + TH / 2 + (i + j) * (TH / 2) });

/** Grid positions (i) across a row for n fighters, centred, tighter when helpers crowd in. */
function rowSlots(n: number): number[] {
  if (n <= 0) return [];
  const gap = n <= 3 ? 1.7 : Math.min(1.7, 6 / (n - 1));
  const start = 3.5 - (gap * (n - 1)) / 2;
  return Array.from({ length: n }, (_, k) => start + k * gap);
}

interface FloorPalette {
  a: string;
  b: string;
  lane: string;
  edgeL: string;
  edgeR: string;
}

/** Each district's paving: two tones, a centre lane, and the slab's two visible edges. */
const FLOOR: Record<string, FloorPalette> = {
  wanhua: { a: '#cfc5b2', b: '#bcb19c', lane: '#a8463a', edgeL: '#8f8676', edgeR: '#a49a88' },
  ximending: { a: '#7a7684', b: '#6a6675', lane: '#e8e4ee', edgeL: '#4a4756', edgeR: '#5a5766' },
  zhongshan: { a: '#b9a48a', b: '#a8937a', lane: '#3d3566', edgeL: '#7a6650', edgeR: '#8c7860' },
  east: { a: '#e6e1ea', b: '#d6d0dc', lane: '#f2a7c3', edgeL: '#a59fb0', edgeR: '#bab4c4' },
  xinyi: { a: '#c4cad3', b: '#b1b8c3', lane: '#4f6d8f', edgeL: '#7d8594', edgeR: '#9098a6' },
  xindian: { a: '#bfd3c4', b: '#abc2b1', lane: '#e6b422', edgeL: '#7f9787', edgeR: '#93ab9b' },
};

/** The floor as stepped 2px strips, so its edges stair-step like pixel art. */
const FLOOR_PATHS = (() => {
  let a = '';
  let b = '';
  let lane = '';
  let edgeL = '';
  let edgeR = '';
  const half = TW / 2;
  const strips = TH / 2;
  for (let i = 0; i < GRID; i++) {
    for (let j = 0; j < GRID; j++) {
      const { x: tx, y: ty } = tile(i, j);
      let d = '';
      for (let s = 0; s < strips; s++) {
        const hw = s < strips / 2 ? (s + 1) * 4 : (strips - s) * 4;
        const y0 = ty - TH / 2 + s * 2;
        d += `M${tx - hw} ${y0}H${tx + hw}V${y0 + 2}H${tx - hw}Z`;
      }
      if (i === 3 || i === 4) lane += d;
      else if ((i + j) % 2 === 0) a += d;
      else b += d;
      if (j === GRID - 1) {
        for (let x = tx - half; x < tx; x += 4) {
          const y = Math.round((ty + (x + 2 - (tx - half)) / 2) / 2) * 2;
          edgeL += `M${x} ${y}H${x + 4}V${y + 12}H${x}Z`;
        }
      }
      if (i === GRID - 1) {
        for (let x = tx; x < tx + half; x += 4) {
          const y = Math.round((ty + TH / 2 - (x + 2 - tx) / 2) / 2) * 2;
          edgeR += `M${x} ${y}H${x + 4}V${y + 12}H${x}Z`;
        }
      }
    }
  }
  return { a, b, lane, edgeL, edgeR };
})();

/** The one status worth a label, most important first. */
function statusLabel(u: Unit): string | undefined {
  if (has(u, 'stun')) return 'STUNNED';
  if (has(u, 'taunt')) return 'TAUNT';
  if (has(u, 'exposed')) return 'EXPOSED';
  if (has(u, 'weak')) return 'WEAK';
  if (has(u, 'guard')) return 'GUARD';
  if (has(u, 'haste')) return 'FAST';
  if (has(u, 'power')) return 'POWER';
  return undefined;
}

/** A pack's colour for washing a helper's borrowed sprite: its main colour, or its accent when the main one is near black. */
function packTint(charId: string | undefined): string | undefined {
  const def = charId ? CHARACTERS[charId] : undefined;
  if (!def) return undefined;
  const [main, accent] = PACKS[def.pack].colors;
  const n = parseInt(main.slice(1), 16);
  const light = 0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255);
  return light < 50 ? accent : main;
}

export function IsoStage({
  units,
  anim,
  floats,
  now,
  speed,
  area,
  night,
  selected,
  onTap,
}: {
  units: Unit[];
  anim: Map<number, StageAnim>;
  floats: StageFloat[];
  now: number;
  speed: number;
  area: string;
  night: boolean;
  selected: number | null;
  onTap: (u: Unit) => void;
}) {
  const pos = new Map<number, Pt>();
  for (const side of ['them', 'you'] as const) {
    for (const row of ['back', 'front'] as const) {
      const list = units.filter((u) => u.side === side && u.row === row).sort((p, q) => p.order - q.order);
      const slots = rowSlots(list.length);
      list.forEach((u, k) => pos.set(u.uid, tile(slots[k]!, ROW_J[side][row])));
    }
  }
  const pal = FLOOR[area] ?? FLOOR.wanhua!;
  const backdrop = artUrl('areas_px', `${area}_${night ? 'night' : 'day'}`);
  const sceneStyle = { ['--ground' as string]: night ? '#2a2148' : pal.edgeL } as CSSProperties;
  const byUid = new Map(units.map((u) => [u.uid, u]));
  return (
    <div className="iso-wrap" data-night={night} style={sceneStyle}>
      <div className="iso-sky" aria-hidden>
        {backdrop && <img className="iso-skyimg" src={backdrop} alt="" draggable={false} />}
      </div>
      <div className="iso-stage" data-night={night}>
        <svg className="iso-floor" viewBox={`0 0 ${W} ${H}`} shapeRendering="crispEdges" aria-hidden>
          <path d={FLOOR_PATHS.edgeL} fill={pal.edgeL} />
          <path d={FLOOR_PATHS.edgeR} fill={pal.edgeR} />
          <path d={FLOOR_PATHS.a} fill={pal.a} />
          <path d={FLOOR_PATHS.b} fill={pal.b} />
          <path d={FLOOR_PATHS.lane} fill={pal.lane} />
        </svg>
        {units.map((u) => {
          const a = anim.get(u.uid);
          return (
            <IsoUnit
              key={u.uid}
              u={u}
              p={pos.get(u.uid)!}
              target={a?.target !== undefined ? pos.get(a.target) : undefined}
              from={a?.from != null ? pos.get(a.from) : undefined}
              a={a}
              floats={floats.filter((f) => f.uid === u.uid)}
              now={now}
              k={pace(speed)}
              tint={u.helper ? packTint(byUid.get(u.summoner ?? -1)?.id) : undefined}
              selected={selected === u.uid}
              onTap={() => onTap(u)}
            />
          );
        })}
      </div>
    </div>
  );
}

function IsoUnit({
  u,
  p,
  target,
  from,
  a,
  floats,
  now,
  k: pc,
  tint,
  selected,
  onTap,
}: {
  u: Unit;
  p: Pt;
  target?: Pt;
  from?: Pt;
  a?: StageAnim;
  floats: StageFloat[];
  now: number;
  /** Pace multiplier for every motion length. */
  k: number;
  tint?: string;
  selected: boolean;
  onTap: () => void;
}) {
  const lungeMs = LUNGE_MS * pc;
  const hitMs = HIT_MS * pc;
  const koMs = KO_MS * pc;
  const dropMs = DROP_MS * pc;
  const hp = Math.max(0, u.hp / u.maxHp);
  const sh = Math.min(1, u.shield / u.maxHp);
  const status = u.alive ? statusLabel(u) : undefined;
  const sprite = artUrl('sprites', u.art);
  const them = u.side === 'them';

  // Motion, in logical px.
  let dx = 0;
  let dy = 0;
  const lunging = !!a && now - a.lunge < lungeMs;
  if (lunging && !still) {
    // Out quickly, a beat at the target, then back: easier to follow than a plain there-and-back.
    const t = (now - a!.lunge) / lungeMs;
    const k = t < 0.35 ? Math.sin((t / 0.35) * (Math.PI / 2)) : t < 0.55 ? 1 : Math.cos(((t - 0.55) / 0.45) * (Math.PI / 2));
    if (target) {
      dx += (target.x - p.x) * 0.42 * k;
      dy += (target.y - p.y) * 0.42 * k;
    } else dy -= 10 * k; // a skill with no single target: a hop
  }
  const hitT = a ? (now - a.hit) / hitMs : 1;
  const hit = hitT >= 0 && hitT < 1;
  const flash = hitT >= 0 && hitT < FLASH_SHARE;
  if (hit && !still) {
    const k = Math.sin(Math.PI * hitT) * 7;
    const vx = from ? p.x - from.x : them ? 1 : -1;
    const vy = from ? p.y - from.y : them ? -0.5 : 0.5;
    const len = Math.hypot(vx, vy) || 1;
    dx += (vx / len) * k;
    dy += (vy / len) * k;
  }
  if (a?.spawn !== undefined && now - a.spawn < dropMs && !still) dy -= (1 - (now - a.spawn) / dropMs) * 48;
  const bob = sprite && u.alive && !still ? (Math.floor(now / BOB_MS) + u.uid) % 2 : 0;
  const tip = u.alive ? 0 : a?.ko !== undefined ? Math.min(1, (now - a.ko) / koMs) : 1;

  const label = `${them ? 'Rival ' : ''}${u.name}${u.level > 1 ? `, level ${u.level}` : ''}, ${u.alive ? `${Math.max(0, Math.ceil(u.hp))} of ${u.maxHp} health` : 'knocked out'}${u.shield > 0 ? `, ${u.shield} shield` : ''}. Tap to inspect.`;
  const figStyle: CSSProperties = { transform: `translate(${cq(dx)}, ${cq(dy - bob)})` };
  const tipStyle: CSSProperties = tip > 0 ? { transform: `perspective(${cq(220)}) rotateX(${tip * 80}deg)`, opacity: tip >= 1 ? 0.55 : 1 } : {};

  return (
    <button
      className="iso-unit"
      data-side={u.side}
      data-alive={u.alive}
      data-hit={flash}
      data-stun={has(u, 'stun')}
      data-helper={u.helper}
      data-selected={selected}
      onClick={onTap}
      aria-label={label}
      style={{ left: cq(p.x), top: cq(p.y), zIndex: Math.round(p.y) + (lunging ? 400 : 0) }}
    >
      <span className="iso-shadow" />
      <span className="iso-base" />
      {sh > 0 && u.alive && <span className="iso-ring" />}
      <span className="iso-fig" style={figStyle}>
        {u.alive && (
          <span className="iso-bars">
            {u.level > 1 && <span className="iso-level">L{u.level}</span>}
            <span className="iso-hp">
              <i style={{ width: `${hp * 100}%` }} data-low={hp < 0.3} />
              {sh > 0 && <b style={{ width: `${sh * 100}%` }} />}
            </span>
            {u.skill && !u.spent && (
              <span className="iso-charge" data-full={u.charge >= 1}>
                <i style={{ width: `${u.charge * 100}%` }} />
              </span>
            )}
          </span>
        )}
        <span className="iso-tip" style={tipStyle}>
          {sprite ? (
            <span className="iso-sprite" data-flip={them}>
              <img src={sprite} alt="" draggable={false} />
              {tint && <span className="iso-tint" style={{ ['--tint' as string]: tint, ['--mask' as string]: `url(${sprite})` }} />}
            </span>
          ) : (
            <span className="iso-card">
              <Portrait id={u.art} face />
            </span>
          )}
        </span>
        {status && <span className="iso-status">{status}</span>}
        {hit && (
          <span className="iso-sparks" key={a!.hit} aria-hidden style={{ ['--spark-ms' as string]: `${Math.round(hitMs * 0.8)}ms` }}>
            <i />
            <i />
            <i />
            <i />
          </span>
        )}
      </span>
      {floats.map((f) => (
        <span key={f.id} className="iso-float" data-kind={f.kind} aria-hidden>
          {f.text}
        </span>
      ))}
    </button>
  );
}
