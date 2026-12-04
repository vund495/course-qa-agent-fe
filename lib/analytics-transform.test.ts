import { describe, expect, it } from "vitest";
import type { QuestionPoint } from "./analytics-api";
import {
  buildAreaPath,
  buildSmoothPath,
  bucketSeries,
  niceScale,
  PADDING,
  PLOT,
  VIEW,
  xPercent,
  yPercent,
} from "./analytics-transform";

function series(length: number): QuestionPoint[] {
  return Array.from({ length }, (_, index) => ({
    date: `2026-01-${String((index % 28) + 1).padStart(2, "0")}`,
    questions: index + 1,
    answers: index + 2,
  }));
}

describe("bucketSeries", () => {
  it("reduces 90 points to at most 30 buckets", () => {
    expect(bucketSeries(series(90)).length).toBeLessThanOrEqual(30);
  });

  it("preserves the total across buckets", () => {
    const points = series(90);
    const bucketed = bucketSeries(points);
    const sum = (list: QuestionPoint[], key: "questions" | "answers") =>
      list.reduce((total, point) => total + point[key], 0);
    expect(sum(bucketed, "questions")).toBe(sum(points, "questions"));
    expect(sum(bucketed, "answers")).toBe(sum(points, "answers"));
  });

  it("returns the same reference when the series already fits", () => {
    const points = series(5);
    expect(bucketSeries(points)).toBe(points);
  });

  it("keeps the first date of each bucket", () => {
    const points = series(60);
    expect(bucketSeries(points)[0].date).toBe(points[0].date);
  });
});

describe("niceScale", () => {
  it("keeps an all-zero series drawable instead of producing NaN", () => {
    const scale = niceScale(0);
    expect(scale.top).toBe(1);
    expect(scale.ticks).toEqual([0, 1]);
    expect(scale.ticks.some(Number.isNaN)).toBe(false);
  });

  it("never emits a fractional tick for a small count", () => {
    const scale = niceScale(1);
    expect(scale.top).toBe(1);
    expect(scale.ticks).toEqual([0, 1]);
  });

  it("rounds the top up to a whole-number tick", () => {
    const scale = niceScale(6);
    expect(scale.top).toBe(6);
    expect(scale.ticks).toEqual([0, 2, 4, 6]);
  });

  it("rounds a large maximum up to the next nice step", () => {
    const scale = niceScale(93);
    expect(scale.top).toBe(100);
    expect(scale.ticks).toEqual([0, 25, 50, 75, 100]);
  });

  it("always starts at zero and ends at the top", () => {
    const scale = niceScale(13);
    expect(scale.ticks[0]).toBe(0);
    expect(scale.ticks[scale.ticks.length - 1]).toBe(scale.top);
  });
});

describe("xPercent / yPercent", () => {
  it("spreads the first and last point across the padded plot", () => {
    expect(xPercent(0, 5)).toBe(PADDING);
    expect(xPercent(4, 5)).toBe(PADDING + PLOT);
  });

  it("centres a single point", () => {
    expect(xPercent(0, 1)).toBe(VIEW / 2);
  });

  it("puts zero on the baseline and the axis top at the plot top", () => {
    expect(yPercent(0, 10)).toBe(PADDING + PLOT);
    expect(yPercent(10, 10)).toBe(PADDING);
  });

  it("falls back to the baseline for a degenerate axis", () => {
    expect(yPercent(5, 0)).toBe(PADDING + PLOT);
  });
});

/**
 * Sample a cubic Bezier segment at `t` in [0, 1].
 */
function cubicAt(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const u = 1 - t;
  return u * u * u * p0 + 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t * p3;
}

/**
 * Walk every coordinate in a path `d` string and return the y values, sampling
 * each cubic segment densely so an overshoot between control points is caught.
 */
function samplePathY(d: string): number[] {
  const tokens = d.match(/[MCZ][^MCZ]*/g) ?? [];
  const ys: number[] = [];
  let current = { x: 0, y: 0 };

  for (const token of tokens) {
    const command = token[0];
    const numbers = (token.slice(1).match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);

    if (command === "M") {
      current = { x: numbers[0], y: numbers[1] };
      ys.push(current.y);
      continue;
    }

    if (command === "C") {
      const [c1x, c1y, c2x, c2y, x, y] = numbers;
      for (let step = 0; step <= 40; step += 1) {
        ys.push(
          cubicAt(current.y, c1y, c2y, y, step / 40),
          // x is sampled too so the assertion below can be checked per point.
          cubicAt(current.x, c1x, c2x, x, step / 40),
        );
      }
      current = { x, y };
      continue;
    }

    if (command === "L") {
      current = { x: numbers[0], y: numbers[1] };
      ys.push(current.y);
    }
  }

  return ys;
}

/** Every y coordinate a path visits, including the Bezier control points. */
function allPathY(d: string): number[] {
  const numbers = (d.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);
  // Pairs are (x, y); every second number is a y coordinate.
  return numbers.filter((_, index) => index % 2 === 1);
}

describe("buildSmoothPath", () => {
  it("returns an empty string for no data", () => {
    expect(buildSmoothPath([], 10)).toBe("");
  });

  it("returns a single move command for one point", () => {
    expect(buildSmoothPath([5], 10)).toBe(`M${(VIEW / 2).toFixed(2)},${yPercent(5, 10).toFixed(2)}`);
  });

  it("emits one cubic segment per interval", () => {
    const d = buildSmoothPath([1, 2, 3, 4], 4);
    expect(d.match(/C/g)).toHaveLength(3);
  });

  it("starts at the first point and ends at the last", () => {
    const values = [0, 3, 1, 6];
    const d = buildSmoothPath(values, 6);
    const tokens = d.match(/[MC][^MC]*/g) ?? [];
    const firstToken = tokens[0] ?? "";
    const first = firstToken.slice(1).split(",").map(Number);
    // The final cubic ends at the last point, so read its last coordinate pair.
    const lastToken = tokens[tokens.length - 1] ?? "";
    const lastNumbers = (lastToken.slice(1).match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);
    expect(first[0]).toBeCloseTo(xPercent(0, values.length), 2);
    expect(first[1]).toBeCloseTo(yPercent(values[0], 6), 2);
    expect(lastNumbers[lastNumbers.length - 2]).toBeCloseTo(
      xPercent(values.length - 1, values.length),
      2,
    );
    expect(lastNumbers[lastNumbers.length - 1]).toBeCloseTo(
      yPercent(values[values.length - 1], 6),
      2,
    );
  });

  /**
   * The whole reason for monotone tangents: a plain spline dips below zero on
   * this shape, which would draw a negative question count.
   */
  it("never dips below the baseline on a spike", () => {
    const values = [0, 0, 0, 6, 0];
    const baseline = yPercent(0, 6);
    const ys = allPathY(buildSmoothPath(values, 6));
    // y grows downward, so "below the baseline" means a larger y.
    expect(Math.max(...ys)).toBeLessThanOrEqual(baseline + 1e-6);
  });

  it("never rises above the axis top on a spike", () => {
    const values = [0, 0, 0, 6, 0];
    const axisTop = yPercent(6, 6);
    const ys = allPathY(buildSmoothPath(values, 6));
    expect(Math.min(...ys)).toBeGreaterThanOrEqual(axisTop - 1e-6);
  });

  it("stays inside the data range for a jagged series", () => {
    const values = [0, 9, 1, 8, 0, 5];
    const top = 9;
    const ys = allPathY(buildSmoothPath(values, top));
    expect(Math.min(...ys)).toBeGreaterThanOrEqual(yPercent(top, top) - 1e-6);
    expect(Math.max(...ys)).toBeLessThanOrEqual(yPercent(0, top) + 1e-6);
  });

  /**
   * A rising series that suddenly flattens is the shape that defeats a plain
   * monotone-tangent spline: the last steep slope keeps pulling the curve up
   * past the final value. Only the Fritsch–Carlson rescale removes it.
   */
  it("does not overshoot on a rising series that flattens out", () => {
    const values = [0, 30, 31, 32];
    const top = 32;
    const ys = allPathY(buildSmoothPath(values, top));
    expect(Math.min(...ys)).toBeGreaterThanOrEqual(yPercent(top, top) - 1e-6);
  });

  it("does not overshoot on a long rising run that flattens", () => {
    const values = [0, 50, 51, 52, 53];
    const top = 53;
    const ys = allPathY(buildSmoothPath(values, top));
    expect(Math.min(...ys)).toBeGreaterThanOrEqual(yPercent(top, top) - 1e-6);
  });

  it("keeps a flat series flat", () => {
    const ys = allPathY(buildSmoothPath([3, 3, 3, 3], 6));
    expect(new Set(ys.map((value) => value.toFixed(4))).size).toBe(1);
  });

  it("keeps an all-zero series on the baseline", () => {
    const baseline = yPercent(0, 1);
    const ys = allPathY(buildSmoothPath([0, 0, 0], 1));
    for (const value of ys) expect(value).toBeCloseTo(baseline, 6);
  });

  it("samples the curve without leaving the data range", () => {
    const values = [0, 0, 0, 6, 0];
    const ys = samplePathY(buildSmoothPath(values, 6));
    expect(Math.max(...ys)).toBeLessThanOrEqual(yPercent(0, 6) + 1e-6);
  });
});

describe("buildAreaPath", () => {
  it("returns an empty string for no data", () => {
    expect(buildAreaPath([], 10)).toBe("");
  });

  it("closes the curve down to the baseline", () => {
    const d = buildAreaPath([1, 4, 2], 4);
    expect(d.endsWith("Z")).toBe(true);
    expect(d).toContain("L");
  });

  it("uses the zero baseline, not the axis top", () => {
    const d = buildAreaPath([1, 4, 2], 4);
    const baseline = yPercent(0, 4).toFixed(2);
    expect(d).toContain(baseline);
  });
});
