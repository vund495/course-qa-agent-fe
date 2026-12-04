/**
 * AI-214 — pure transforms for the teacher analytics chart.
 *
 * Deliberately dependency-free and side-effect-free so they can be unit tested
 * without a DOM. Nothing here re-derives a backend aggregate: `bucketSeries`
 * only regroups points, it never invents a total.
 */

import type { QuestionPoint } from "./analytics-api";

/**
 * Downsample a daily series so a 90-day window still renders in ~30 bars.
 * Buckets preserve the sum, so the shape changes but no data is lost.
 */
export function bucketSeries(points: QuestionPoint[], maxBuckets = 30): QuestionPoint[] {
  if (points.length <= maxBuckets) return points;
  const size = Math.ceil(points.length / maxBuckets);
  const out: QuestionPoint[] = [];
  for (let i = 0; i < points.length; i += size) {
    const slice = points.slice(i, i + size);
    out.push({
      date: slice[0].date,
      questions: slice.reduce((sum, point) => sum + point.questions, 0),
      answers: slice.reduce((sum, point) => sum + point.answers, 0),
    });
  }
  return out;
}

export type AxisScale = {
  /** Highest tick — the value the top of the plot maps to. */
  top: number;
  /** Ascending tick values, always starting at 0. */
  ticks: number[];
};

const NICE_STEPS = [1, 2, 2.5, 5, 10];

/**
 * Build a count axis whose labels are whole numbers.
 *
 * A raw `max / intervals` step produces labels like `0 / 3 / 6 / 9 / 12`; the
 * step is first rounded up to the next "nice" magnitude (1, 2, 2.5, 5, 10 ×
 * 10^k) and then to an integer, because every series here counts messages.
 */
export function niceScale(max: number, intervals = 4): AxisScale {
  if (!Number.isFinite(max) || max <= 0) return { top: 1, ticks: [0, 1] };

  const rawStep = max / intervals;
  const magnitude = 10 ** Math.floor(Math.log10(rawStep));
  const niceStep =
    NICE_STEPS.map((factor) => factor * magnitude).find((step) => step >= rawStep) ??
    NICE_STEPS[NICE_STEPS.length - 1] * magnitude;

  const step = Math.max(1, Math.ceil(niceStep));
  const top = Math.ceil(max / step) * step;

  const ticks: number[] = [];
  for (let value = 0; value <= top; value += step) ticks.push(value);
  return { top, ticks };
}

// ============================================================================
// Plot geometry
// ============================================================================

/** Side of the square viewBox the chart is drawn in. */
export const VIEW = 100;
/** Inset that keeps the stroke from being clipped at the edges. */
export const PADDING = 4;
/** Height of the drawable area inside the padding. */
export const PLOT = VIEW - PADDING * 2;

/** Horizontal position of point `index`, as a viewBox coordinate. */
export function xPercent(index: number, count: number): number {
  if (count <= 1) return VIEW / 2;
  return PADDING + (index * PLOT) / (count - 1);
}

/** Vertical position of `value`, as a viewBox coordinate (0 = top). */
export function yPercent(value: number, top: number): number {
  if (top <= 0) return VIEW - PADDING;
  return VIEW - PADDING - (value / top) * PLOT;
}

/**
 * Fritsch–Carlson tangents for monotone cubic interpolation.
 *
 * A plain Catmull-Rom / cardinal spline overshoots: on `0, 0, 0, 6, 0` it dips
 * below zero before the spike and again after it, drawing negative question
 * counts that never existed. The clamp in the second loop is what removes that
 * overshoot — dropping it silently reintroduces the bug.
 */
function monotoneTangents(xs: number[], ys: number[]): number[] {
  const n = xs.length;
  if (n === 0) return [];
  if (n === 1) return [0];

  const delta: number[] = [];
  for (let i = 0; i < n - 1; i += 1) {
    const h = xs[i + 1] - xs[i];
    delta.push(h === 0 ? 0 : (ys[i + 1] - ys[i]) / h);
  }

  const m: number[] = new Array<number>(n);
  m[0] = delta[0];
  m[n - 1] = delta[n - 2];
  for (let i = 1; i < n - 1; i += 1) {
    // A local extremum gets a flat tangent, so the curve turns instead of
    // sailing past the data point.
    m[i] = delta[i - 1] * delta[i] <= 0 ? 0 : (delta[i - 1] + delta[i]) / 2;
  }

  for (let i = 0; i < n - 1; i += 1) {
    if (delta[i] === 0) {
      m[i] = 0;
      m[i + 1] = 0;
      continue;
    }
    const alpha = m[i] / delta[i];
    const beta = m[i + 1] / delta[i];
    const magnitude = alpha * alpha + beta * beta;
    if (magnitude > 9) {
      const tau = 3 / Math.sqrt(magnitude);
      m[i] = tau * alpha * delta[i];
      m[i + 1] = tau * beta * delta[i];
    }
  }

  return m;
}

/**
 * Smooth path through `values`, clamped so it never leaves the data range.
 *
 * Returns an SVG `d` attribute in viewBox coordinates. The curve is a cubic
 * Bezier per interval with monotone tangents, so it stays inside
 * `[min(values), max(values)]` — the chart can never imply a count that the
 * backend did not return.
 */
export function buildSmoothPath(values: number[], top: number): string {
  if (values.length === 0) return "";

  const xs = values.map((_, index) => xPercent(index, values.length));
  const ys = values.map((value) => yPercent(value, top));

  const start = `M${xs[0].toFixed(2)},${ys[0].toFixed(2)}`;
  if (values.length === 1) return start;

  const m = monotoneTangents(xs, ys);
  const parts: string[] = [start];

  for (let i = 0; i < values.length - 1; i += 1) {
    const h = xs[i + 1] - xs[i];
    const c1x = xs[i] + h / 3;
    const c1y = ys[i] + (m[i] * h) / 3;
    const c2x = xs[i + 1] - h / 3;
    const c2y = ys[i + 1] - (m[i + 1] * h) / 3;
    parts.push(
      `C${c1x.toFixed(2)},${c1y.toFixed(2)} ` +
        `${c2x.toFixed(2)},${c2y.toFixed(2)} ` +
        `${xs[i + 1].toFixed(2)},${ys[i + 1].toFixed(2)}`,
    );
  }

  return parts.join(" ");
}

/** The same curve, closed down to the zero baseline so it can be filled. */
export function buildAreaPath(values: number[], top: number): string {
  if (values.length === 0) return "";
  const baseline = yPercent(0, top).toFixed(2);
  const first = xPercent(0, values.length).toFixed(2);
  const last = xPercent(values.length - 1, values.length).toFixed(2);
  return `${buildSmoothPath(values, top)} L${last},${baseline} L${first},${baseline} Z`;
}
