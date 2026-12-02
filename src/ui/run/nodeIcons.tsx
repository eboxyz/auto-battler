/**
 * Map-node symbols and the scooter token. Codex's 16 × 16 pixel art (art/source/nodes/<id>.png) is
 * used when it has been imported; until then these code-drawn stand-ins keep the same size and
 * meaning: a glove for a fight, a speech bubble for an event, a diamond for an elite, an awning for
 * a market and a crown for a boss.
 */
import { artUrl } from '../art';

const BITMAPS: Record<string, string[]> = {
  fight: [
    '................',
    '....#######.....',
    '...#########....',
    '..###.##.##.#...',
    '..###########...',
    '..############..',
    '..############..',
    '..###########...',
    '...##########...',
    '...#########....',
    '....#######.....',
    '....#######.....',
    '....#######.....',
    '.....#####......',
    '................',
    '................',
  ],
  event: [
    '................',
    '..############..',
    '.##############.',
    '.##..........##.',
    '.##.###..###.##.',
    '.##..........##.',
    '.##.#######..##.',
    '.##..........##.',
    '.##############.',
    '..############..',
    '....###.........',
    '....##..........',
    '....#...........',
    '................',
    '................',
    '................',
  ],
  elite: [
    '................',
    '.......##.......',
    '......####......',
    '.....######.....',
    '....###..###....',
    '...###....###...',
    '..###......###..',
    '.###........###.',
    '.###........###.',
    '..###......###..',
    '...###....###...',
    '....###..###....',
    '.....######.....',
    '......####......',
    '.......##.......',
    '................',
  ],
  market: [
    '................',
    '..############..',
    '.##############.',
    '.##..##..##..##.',
    '.##..##..##..##.',
    '.##############.',
    '..#.##.##.##.#..',
    '................',
    '..##........##..',
    '..##........##..',
    '..############..',
    '..############..',
    '..##........##..',
    '..##........##..',
    '................',
    '................',
  ],
  boss: [
    '................',
    '................',
    '..#....##....#..',
    '..##..####..##..',
    '..###.####.###..',
    '..############..',
    '..############..',
    '..###..##..###..',
    '..############..',
    '...##########...',
    '...##########...',
    '................',
    '..############..',
    '..############..',
    '................',
    '................',
  ],
  scooter: [
    '................',
    '..........##....',
    '...........#....',
    '...........#....',
    '....######.#....',
    '...########.....',
    '...#########....',
    '..###########...',
    '..############..',
    '.##############.',
    '.###.######.###.',
    '.##...####...##.',
    '.##...####...##.',
    '..#..........#..',
    '...##......##...',
    '................',
  ],
};

/** One rect per horizontal run of filled pixels. */
function Bitmap({ rows, className }: { rows: string[]; className?: string }) {
  const runs: { x: number; y: number; w: number }[] = [];
  rows.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      if (row[x] !== '#') {
        x++;
        continue;
      }
      const start = x;
      while (row[x] === '#') x++;
      runs.push({ x: start, y, w: x - start });
    }
  });
  return (
    <svg className={className} viewBox="0 0 16 16" shapeRendering="crispEdges" aria-hidden>
      {runs.map((r) => (
        <rect key={`${r.x}-${r.y}`} x={r.x} y={r.y} width={r.w} height={1} fill="currentColor" />
      ))}
    </svg>
  );
}

const ICON_FOR: Record<string, string> = { opening: 'fight', fight: 'fight', event: 'event', elite: 'elite', market: 'market', boss: 'boss' };

/** A node kind's symbol (or the scooter), drawn at 2× in pixel style. */
export function NodeIcon({ kind, className = 'node-icon' }: { kind: string; className?: string }) {
  const id = ICON_FOR[kind] ?? kind;
  const art = artUrl('nodes', id);
  if (art) return <img className={className} src={art} alt="" draggable={false} />;
  return <Bitmap rows={BITMAPS[id] ?? BITMAPS.fight!} className={className} />;
}
