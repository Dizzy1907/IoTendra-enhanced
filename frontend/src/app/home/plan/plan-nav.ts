// Spatial arrow-key movement between plan rooms. Pure, so Node can test it.
import type { PlanRoom, Rect } from './plan-layout';

type Placed = PlanRoom & { rect: Rect };

const DIRS: Record<string, [number, number]> = {
    ArrowRight: [1, 0],
    ArrowLeft: [-1, 0],
    ArrowDown: [0, 1],
    ArrowUp: [0, -1],
};

/** Gap between intervals [a0, a1) and [b0, b1); 0 when they overlap or touch. */
function intervalGap(a0: number, a1: number, b0: number, b1: number): number {
    return Math.max(0, b0 - a1, a0 - b1);
}

function readingOrder(a: Placed, b: Placed): number {
    return a.rect.y - b.rect.y || a.rect.x - b.rect.x;
}

/**
 * The room to focus after `key` from room `fromId`: arrows pick the closest room in that
 * direction (rooms sharing a wall first), Home/End the first/last in reading order.
 * Returns `fromId` at an edge and null for keys it does not handle.
 */
export function nearestRoom(rooms: PlanRoom[], fromId: string | null, key: string): string | null {
    const placed = rooms.filter((r): r is Placed => !!r.rect).sort(readingOrder);
    if (!placed.length) return null;
    if (key === 'Home') return placed[0].id;
    if (key === 'End') return placed[placed.length - 1].id;
    const dir = DIRS[key];
    if (!dir) return null;
    const from = placed.find(r => r.id === fromId);
    if (!from) return placed[0].id;

    const [dx, dy] = dir;
    const f = from.rect;
    const fcx = f.x + f.w / 2;
    const fcy = f.y + f.h / 2;
    let best: Placed | null = null;
    let bestScore: [number, number] = [Infinity, Infinity];
    for (const r of placed) {
        if (r === from) continue;
        const t = r.rect;
        // Must lie wholly on that side (touching allowed).
        const ahead = dx > 0 ? t.x >= f.x + f.w : dx < 0 ? t.x + t.w <= f.x : dy > 0 ? t.y >= f.y + f.h : t.y + t.h <= f.y;
        if (!ahead) continue;
        const gap = dx ? intervalGap(f.x, f.x + f.w, t.x, t.x + t.w) : intervalGap(f.y, f.y + f.h, t.y, t.y + t.h);
        const side = dx ? intervalGap(f.y, f.y + f.h, t.y, t.y + t.h) : intervalGap(f.x, f.x + f.w, t.x, t.x + t.w);
        const centre = dx ? Math.abs(t.y + t.h / 2 - fcy) : Math.abs(t.x + t.w / 2 - fcx);
        const score: [number, number] = [gap + 2 * side, centre];
        if (score[0] < bestScore[0] || (score[0] === bestScore[0] && score[1] < bestScore[1])) {
            best = r;
            bestScore = score;
        }
    }
    return best ? best.id : from.id;
}
