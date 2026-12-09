/** Reine Berechnungen für die Zeitleiste (Spuren & Überschneidungen). */

export const DAY_START = 6 * 60; // 06:00
export const DAY_END = 23 * 60; // 23:00
export const SLOT_MIN = 30;
export const SLOT_COUNT = (DAY_END - DAY_START) / SLOT_MIN;

export interface Block {
  key: string;
  kind: "event" | "todo";
  id: string;
  title: string;
  start: number; // Minuten seit Mitternacht
  end: number;
}

export interface PlacedBlock extends Block {
  lane: number;
  lanes: number;
  overlaps: boolean;
}

export function overlaps(a: { start: number; end: number }, b: { start: number; end: number }) {
  return a.start < b.end && b.start < a.end;
}

/** Ordnet sich überschneidende Blöcke nebeneinander an und markiert Konflikte. */
export function layoutBlocks(blocks: Block[]): PlacedBlock[] {
  const sorted = [...blocks].sort((a, b) => a.start - b.start || b.end - a.end);
  const result: PlacedBlock[] = [];
  let cluster: PlacedBlock[] = [];
  let clusterEnd = -1;
  let laneEnds: number[] = [];

  const flush = () => {
    const lanes = Math.max(1, laneEnds.length);
    cluster.forEach((b) => (b.lanes = lanes));
    result.push(...cluster);
    cluster = [];
    laneEnds = [];
  };

  for (const b of sorted) {
    if (cluster.length && b.start >= clusterEnd) flush();
    let lane = laneEnds.findIndex((end) => end <= b.start);
    if (lane === -1) {
      lane = laneEnds.length;
      laneEnds.push(b.end);
    } else laneEnds[lane] = b.end;
    cluster.push({ ...b, lane, lanes: 1, overlaps: false });
    clusterEnd = Math.max(clusterEnd, b.end);
  }
  flush();

  for (const a of result) a.overlaps = result.some((b) => b !== a && overlaps(a, b));
  return result;
}

export function clamp(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, n));
}
