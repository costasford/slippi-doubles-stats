import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent } from "react";
import type { GameReport, Player, Punish } from "../report";
import { orderedPlayers } from "../lib/players";
import { PlayerTag } from "./PlayerTag";
import { Hint } from "./Hint";

/**
 * A game's timeline (src/timeline.mjs): a row per player, their percent through each stock built up in layers by who
 * dealt it -- each opponent in their own colour, a teammate's friendly fire and damage nobody dealt (the magnifying
 * glass, a fighter's own move) in greys -- with each KO marked. Every layer is a hit the report credits, summed; a rise
 * no hit accounts for is nobody's. The colours tell the two opponents in one row apart (each team's pair checked with
 * the dataviz validator, 31 Dec 2026: blue/orange and aqua/yellow, every adjacent-pair check passing in both modes);
 * identity never rests on colour alone: the legend names them, the readout and the table say who.
 */

const ROW = 64;
const LABEL = 20;
const GAP = 10;
const PAD = { left: 44, right: 12, top: 4, bottom: 24 };
const SLOTS = ["var(--tl-1)", "var(--tl-2)", "var(--tl-3)", "var(--tl-4)"];
const FRIENDLY = "var(--tl-friendly)";
const NOBODY = "var(--tl-nobody)";

type Cat = number | "friendly" | "nobody";

interface Step {
  frame: number;
  percent: number;
  layers: number[];
}
interface Stock {
  number: number;
  start: number;
  end: number;
  steps: Step[];
  /** The KO that ended it, where one did. */
  ko: GameReport["kills"][number] | null;
}
interface Row {
  player: Player;
  cats: Cat[];
  stocks: Stock[];
  /** Frames where this player's percent rose, in order: the stops the arrow keys step through. */
  rises: number[];
}

const secondsLabel = (frame: number) => {
  const s = Math.max(0, Math.floor(frame / 60));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};
const pct = (n: number) => `${n.toFixed(n >= 100 ? 0 : 1)}%`;
const niceTop = (max: number) => Math.max(100, Math.ceil(max / 50) * 50);

function buildRows(report: GameReport, players: Player[]): Row[] {
  const timeline = report.timeline!;
  const teamOf = new Map(players.map((p) => [p.index, p.teamId]));
  const hitsAt = new Map<string, [number | null, number][]>();
  for (let i = 0; i < timeline.hits.length; i += 4) {
    const key = `${timeline.hits[i]}:${timeline.hits[i + 1]}`;
    const list = hitsAt.get(key) ?? [];
    list.push([timeline.hits[i + 2] as number | null, timeline.hits[i + 3] as number]);
    hitsAt.set(key, list);
  }
  return players.map((player) => {
    const friendlyTo = (attacker: number) => attacker === player.index || (report.isTeams && teamOf.get(attacker) === player.teamId);
    const opponents = players.filter((p) => !friendlyTo(p.index)).map((p) => p.index);
    const cats: Cat[] = [...opponents, "friendly", "nobody"];
    const catIndex = (attacker: number | null) => (attacker == null ? cats.length - 1 : friendlyTo(attacker) ? cats.length - 2 : cats.indexOf(attacker));
    const kills = report.kills.filter((k) => k.victim === player.index).sort((a, b) => a.frame - b.frame);
    const used = new Set<number>();
    const row = timeline.players.find((p) => p.index === player.index);
    const points = row?.points ?? [];
    const lives = row?.lives ?? [];
    const stocks: Stock[] = [];
    const rises: number[] = [];
    // Each stock is a life src/timeline.mjs read off the action states -- not the stock count, which a partner's steal
    // also lowers -- with the percent's points inside it.
    for (let l = 0; l < lives.length; l += 3) {
      const [from, to, died] = [lives[l], lives[l + 1], lives[l + 2]];
      let percent = 0;
      let i = 0;
      for (; i < points.length && (points[i] as number) <= from; i += 3) percent = points[i + 1] ?? percent;
      const cats0 = cats.map(() => 0);
      // A stock that starts with damage on it (none should) keeps it as nobody's rather than drawing a gap.
      if (percent > 0) cats0[cats.length - 1] = percent;
      let layers = cats0;
      const stock: Stock = { number: stocks.length + 1, start: Math.max(0, from), end: to, steps: [{ frame: Math.max(0, from), percent, layers: [...layers] }], ko: null };
      for (; i < points.length && (points[i] as number) <= to; i += 3) {
        const frame = points[i] as number;
        const next = points[i + 1];
        if (next == null) continue;
        const rise = next - percent;
        if (rise > 0) {
          let credited = 0;
          for (const [attacker, damage] of hitsAt.get(`${frame}:${player.index}`) ?? []) {
            layers[catIndex(attacker)] += damage;
            credited += damage;
          }
          if (rise - credited > 0.005) layers[cats.length - 1] += rise - credited;
          rises.push(frame);
        }
        // Keep the stack's top on the recorded percent: a heal, or a hit's rounding, scales the layers to it.
        const total = layers.reduce((sum, v) => sum + v, 0);
        if (total > 0 && Math.abs(total - next) > 0.005) layers = layers.map((v) => (v * next) / total);
        percent = next;
        stock.steps.push({ frame, percent, layers: [...layers] });
      }
      // Its KO: the report's kill of this player at the death, each kill used once (the stock computer's frame is the
      // first dying frame, one after the life's last).
      if (died) {
        const kill = kills.find((k, n) => !used.has(n) && k.frame >= from && k.frame <= to + 10);
        if (kill) {
          used.add(kills.indexOf(kill));
          stock.ko = kill;
        }
      }
      stocks.push(stock);
    }
    return { player, cats, stocks, rises };
  });
}

/** Where a frame falls in a row: its stock and the step in force then. */
function stepAt(row: Row, frame: number): { stock: Stock; step: Step } | null {
  const stock = row.stocks.find((s) => frame >= s.start && frame <= s.end);
  if (!stock) return null;
  let step = stock.steps[0];
  for (const s of stock.steps) if (s.frame <= frame) step = s;
  return { stock, step };
}

function punishAt(report: GameReport, victim: number, frame: number): Punish | null {
  const covering = report.punishes.filter((p) => p.victim === victim && p.startFrame <= frame && (p.endFrame ?? Infinity) >= frame);
  return covering.length ? covering[covering.length - 1] : null;
}

export function TimelineChart({ report, onShowPunish }: { report: GameReport; onShowPunish: (key: string) => void }) {
  const headingId = useId();
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(720);
  // Where the chart is being read; `keys` where the keyboard put it there, the only time the readout speaks (found by
  // review, 31 Dec 2026: a status region that changed on every pointer move read out a stream to a mouse user).
  const [at, setAt] = useState<{ row: number; frame: number; keys?: boolean } | null>(null);
  const [table, setTable] = useState(false);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.max(300, Math.floor(entry.contentRect.width))));
    observer.observe(el);
    return () => observer.disconnect();
    // The plot's box is a new element each time the chart is shown again after the table.
  }, [table]);

  const players = useMemo(() => orderedPlayers(report), [report]);
  const rows = useMemo(() => (report.timeline ? buildRows(report, players) : []), [report, players]);
  // A colour per player, a team's two side by side: the first team shown takes slots 1-2, the next 3-4.
  const colour = useMemo(() => {
    const map = new Map<number, string>();
    players.forEach((p, i) => map.set(p.index, SLOTS[i] ?? "var(--muted)"));
    return map;
  }, [players]);
  const name = (index: number | null) => players.find((p) => p.index === index)?.name ?? "Unknown";
  if (!report.timeline || rows.length === 0) return null;

  const lastFrame = Math.max(1, report.timeline.lastFrame);
  const top = niceTop(Math.max(...rows.flatMap((r) => r.stocks.flatMap((s) => s.steps.map((t) => t.percent))), 0));
  const plotW = width - PAD.left - PAD.right;
  const rowTop = (r: number) => PAD.top + r * (LABEL + ROW + GAP) + LABEL;
  const height = PAD.top + rows.length * (LABEL + ROW + GAP) + PAD.bottom;
  const x = (frame: number) => PAD.left + (Math.min(Math.max(frame, 0), lastFrame) / lastFrame) * plotW;
  const y = (r: number, percent: number) => rowTop(r) + ROW - (Math.min(percent, top) / top) * ROW;
  const minuteStep = lastFrame > 60 * 60 * 6 ? 120 : lastFrame > 60 * 60 * 3 ? 60 : 30;
  const ticks: number[] = [];
  for (let s = 0; s * 60 <= lastFrame; s += minuteStep) ticks.push(s * 60);

  const catColour = (cat: Cat) => (cat === "friendly" ? FRIENDLY : cat === "nobody" ? NOBODY : (colour.get(cat) ?? "var(--muted)"));
  const catName = (cat: Cat) => (cat === "friendly" ? "friendly fire" : cat === "nobody" ? "nobody" : name(cat));

  // A layer's step area through a stock: its top edge forward, its bottom edge back.
  const layerPath = (r: number, stock: Stock, k: number) => {
    const edges = stock.steps.map((s, i) => {
      const lower = s.layers.slice(0, k).reduce((a, v) => a + v, 0);
      const to = i + 1 < stock.steps.length ? stock.steps[i + 1].frame : stock.end;
      return { from: s.frame, to, lower, upper: lower + s.layers[k] };
    });
    if (!edges.some((e) => e.upper - e.lower > 0.001)) return null;
    const topEdge = edges.map((e) => `${x(e.from).toFixed(1)},${y(r, e.upper).toFixed(1)} ${x(e.to).toFixed(1)},${y(r, e.upper).toFixed(1)}`).join(" ");
    const bottomEdge = [...edges].reverse().map((e) => `${x(e.to).toFixed(1)},${y(r, e.lower).toFixed(1)} ${x(e.from).toFixed(1)},${y(r, e.lower).toFixed(1)}`).join(" ");
    return `M${topEdge} L${bottomEdge} Z`;
  };
  const outline = (r: number, stock: Stock) =>
    "M" +
    stock.steps
      .map((s, i) => {
        const to = i + 1 < stock.steps.length ? stock.steps[i + 1].frame : stock.end;
        return `${x(s.frame).toFixed(1)},${y(r, s.percent).toFixed(1)} ${x(to).toFixed(1)},${y(r, s.percent).toFixed(1)}`;
      })
      .join(" L");

  const fromPointer = (e: MouseEvent<SVGRectElement>) => {
    const rect = e.currentTarget.ownerSVGElement?.getBoundingClientRect();
    if (!rect) return null;
    const px = ((e.clientX - rect.left) / rect.width) * width;
    const py = ((e.clientY - rect.top) / rect.height) * height;
    const row = Math.min(rows.length - 1, Math.max(0, Math.floor((py - PAD.top) / (LABEL + ROW + GAP))));
    const frame = Math.round(((px - PAD.left) / plotW) * lastFrame);
    return { row, frame: Math.min(lastFrame, Math.max(0, frame)) };
  };
  const open = (spot: { row: number; frame: number } | null) => {
    if (!spot) return;
    const punish = punishAt(report, rows[spot.row].player.index, spot.frame);
    if (punish) onShowPunish(punish.key);
  };
  const onKey = (e: KeyboardEvent<SVGSVGElement>) => {
    const row = at?.row ?? 0;
    const rises = rows[row].rises;
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault();
      if (rises.length === 0) return;
      const frame = at?.frame ?? (e.key === "ArrowRight" ? -1 : Infinity);
      const next = e.key === "ArrowRight" ? rises.find((f) => f > frame) : [...rises].reverse().find((f) => f < frame);
      setAt({ row, frame: next ?? (e.key === "ArrowRight" ? rises[rises.length - 1] : rises[0]), keys: true });
    } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const next = Math.min(rows.length - 1, Math.max(0, row + (e.key === "ArrowDown" ? 1 : -1)));
      setAt({ row: next, frame: at?.frame ?? 0, keys: true });
    } else if (e.key === "Enter") {
      open(at);
    } else if (e.key === "Escape") setAt(null);
  };

  const spot = at ? stepAt(rows[at.row], at.frame) : null;
  const spotPunish = at ? punishAt(report, rows[at.row].player.index, at.frame) : null;
  const hitsHere = at
    ? (() => {
        const out: [number | null, number][] = [];
        const t = report.timeline!;
        for (let i = 0; i < t.hits.length; i += 4) if (t.hits[i] === at.frame && t.hits[i + 1] === rows[at.row].player.index) out.push([t.hits[i + 2] as number | null, t.hits[i + 3] as number]);
        return out;
      })()
    : [];
  const breakdown = (row: Row, step: Step) =>
    row.cats
      .map((cat, k) => [cat, step.layers[k]] as const)
      .filter(([, v]) => v > 0.05)
      .map(([cat, v]) => `${catName(cat)} ${pct(v)}`)
      .join(", ");
  const readout = !at?.keys
    ? ""
    : spot
      ? `${rows[at.row].player.name}, ${secondsLabel(at.frame)}: ${pct(spot.step.percent)} on stock ${spot.stock.number}` +
        (hitsHere.length ? `, hit by ${hitsHere.map(([a, d]) => `${a == null ? "nobody" : name(a)} for ${pct(d)}`).join(" and ")}` : "") +
        (spot.step.percent > 0 ? `. This stock: ${breakdown(rows[at.row], spot.step)}` : "") +
        (spotPunish ? ". Enter shows its punish." : "")
      : `${rows[at.row].player.name}, ${secondsLabel(at.frame)}: no stock in play`;

  return (
    <section className="panel timeline" aria-labelledby={headingId}>
      <div className="heading-row">
        <h3 id={headingId} className="section-heading">
          Timeline
        </h3>
        <Hint
          label="the timeline"
          text="Each player's percent through the game, stock by stock, built up in layers by who dealt it: each opponent in their own colour, a teammate's hits and damage nobody dealt (the magnifying glass, a fighter's own move) in greys. Every layer is hits this page credits, added up. ✕ marks a KO. Time runs from GO. Hover, or focus the chart and use the arrow keys, to read a moment; click or press Enter to open its punish."
        />
        <button type="button" className="link small timeline-toggle" aria-pressed={table} onClick={() => setTable((t) => !t)}>
          {table ? "Show the chart" : "Show as a table"}
        </button>
      </div>
      <ul className="timeline-legend small">
        {players.map((p) => (
          <li key={p.index}>
            <span className="swatch" style={{ background: colour.get(p.index) }} aria-hidden="true" />
            <span>
              <strong>{p.characterShort}</strong> <span className="muted">P{p.port}</span> {p.name}
              {p.isMe && <span className="you">You</span>}
            </span>
          </li>
        ))}
        <li>
          <span className="swatch" style={{ background: FRIENDLY }} aria-hidden="true" />
          Teammate (friendly fire)
        </li>
        <li>
          <span className="swatch" style={{ background: NOBODY }} aria-hidden="true" />
          Nobody
        </li>
      </ul>
      {table ? (
        <TimelineTable report={report} rows={rows} catName={catName} />
      ) : (
        <div className="timeline-plot" ref={box}>
          <svg
            width={width}
            height={height}
            viewBox={`0 0 ${width} ${height}`}
            // An application, not an image: a screen reader in browse mode passes an image's arrow keys to its own
            // cursor, and they never reach the chart (found by review, 31 Dec 2026).
            role="application"
            aria-roledescription="chart"
            aria-label={`Each player's percent through the game, stock by stock, coloured by who dealt it. Arrow keys step through the hits, up and down change player, Enter opens a hit's punish; "Show as a table" has every stock.`}
            tabIndex={0}
            onKeyDown={onKey}
            onBlur={() => setAt(null)}
          >
            {rows.map((row, r) => (
              <g key={row.player.index}>
                <text className="row-label" x={PAD.left} y={rowTop(r) - 6}>
                  {`${row.player.characterShort} · ${row.player.name} (P${row.player.port})`}
                </text>
                <line className="grid" x1={PAD.left} x2={PAD.left + plotW} y1={y(r, top)} y2={y(r, top)} />
                <line className="baseline" x1={PAD.left} x2={PAD.left + plotW} y1={y(r, 0)} y2={y(r, 0)} />
                <text className="tick" x={PAD.left - 6} y={y(r, top)} dy="0.32em" textAnchor="end">
                  {`${top}%`}
                </text>
                <text className="tick" x={PAD.left - 6} y={y(r, 0)} dy="0.32em" textAnchor="end">
                  0
                </text>
                {row.stocks.map((stock) => (
                  <g key={stock.number}>
                    {row.cats.map((cat, k) => {
                      const d = layerPath(r, stock, k);
                      return d ? <path key={String(cat)} className="layer" d={d} style={{ fill: catColour(cat) }} /> : null;
                    })}
                    <path className="outline" d={outline(r, stock)} />
                    {stock.ko && (
                      <g className="ko" transform={`translate(${x(stock.ko.frame).toFixed(1)},${y(r, stock.ko.percent ?? stock.steps[stock.steps.length - 1].percent).toFixed(1)})`}>
                        <line x1={-4} y1={-4} x2={4} y2={4} />
                        <line x1={-4} y1={4} x2={4} y2={-4} />
                      </g>
                    )}
                  </g>
                ))}
              </g>
            ))}
            {ticks.map((t) => (
              <text key={t} className="tick" x={x(t)} y={height - 6} textAnchor={t === 0 ? "start" : "middle"}>
                {secondsLabel(t)}
              </text>
            ))}
            {at && (
              <line className="crosshair" x1={x(at.frame)} x2={x(at.frame)} y1={rowTop(0) - 2} y2={rowTop(rows.length - 1) + ROW} />
            )}
            {at && spot && <circle className="spot" cx={x(at.frame)} cy={y(at.row, spot.step.percent)} r={4} />}
            <rect
              className="hit"
              x={PAD.left - 8}
              y={0}
              width={plotW + 16}
              height={height}
              onPointerMove={(e) => setAt(fromPointer(e))}
              onPointerLeave={() => setAt(null)}
              onClick={(e) => open(fromPointer(e))}
              style={{ cursor: spotPunish ? "pointer" : "default" }}
            />
          </svg>
          <p className="visually-hidden" role="status">
            {readout}
          </p>
          {at && (
            <div
              className="timeline-tip small"
              aria-hidden="true"
              // Beside the pointer, level with the row read, on whichever side has room: it covers no other row.
              style={x(at.frame) > width - 260 ? { right: `${width - x(at.frame) + 14}px`, top: `${rowTop(at.row) - LABEL}px` } : { left: `${x(at.frame) + 14}px`, top: `${rowTop(at.row) - LABEL}px` }}
            >
              <strong>{rows[at.row].player.name}</strong> <span className="muted">{secondsLabel(at.frame)}</span>
              {spot ? (
                <>
                  <div>
                    {pct(spot.step.percent)} <span className="muted">stock {spot.stock.number}</span>
                  </div>
                  {hitsHere.length > 0 && <div>Hit by {hitsHere.map(([a, d]) => `${a == null ? "nobody" : name(a)} ${pct(d)}`).join(", ")}</div>}
                  {spot.step.percent > 0 && <div className="muted">This stock: {breakdown(rows[at.row], spot.step)}</div>}
                  {spotPunish && <div className="muted">Click to open the punish from {spotPunish.startClock}</div>}
                </>
              ) : (
                <div className="muted">No stock in play</div>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}

/** Every stock as a row: who it was, when, how it ended and who dealt its damage. */
function TimelineTable({ report, rows, catName }: { report: GameReport; rows: Row[]; catName: (cat: Cat) => string }) {
  return (
    <div className="table-scroll">
      <table className="timeline-table small">
        <caption className="visually-hidden">Each stock: its player, when it ran, how it ended and who dealt its damage</caption>
        <thead>
          <tr>
            <th scope="col">Player</th>
            <th scope="col">Stock</th>
            <th scope="col">From</th>
            <th scope="col">To</th>
            <th scope="col">Percent</th>
            <th scope="col">Ended</th>
            <th scope="col">Damage by</th>
          </tr>
        </thead>
        <tbody>
          {rows.flatMap((row) =>
            row.stocks.map((stock) => {
              const last = stock.steps[stock.steps.length - 1];
              const by = row.cats
                .map((cat, k) => [cat, last.layers[k]] as const)
                .filter(([, v]) => v > 0.05)
                .map(([cat, v]) => `${catName(cat)} ${pct(v)}`)
                .join(", ");
              return (
                <tr key={`${row.player.index}:${stock.number}`}>
                  <th scope="row">
                    <PlayerTag player={row.player} compact />
                  </th>
                  <td>{stock.number}</td>
                  <td>{secondsLabel(stock.start)}</td>
                  <td>{secondsLabel(stock.end)}</td>
                  <td>{pct(last.percent)}</td>
                  <td>{stock.ko ? `KO${stock.ko.killer != null ? ` by ${catName(stock.ko.killer)}` : ""}${stock.ko.move ? `, ${stock.ko.move}` : ""}` : report.result.ending === "stocks" ? "not lost" : "game end"}</td>
                  <td>{by || "—"}</td>
                </tr>
              );
            }),
          )}
        </tbody>
      </table>
    </div>
  );
}
