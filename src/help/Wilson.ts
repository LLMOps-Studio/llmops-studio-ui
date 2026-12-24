const Z = 1.959964;

/** The 95% Wilson interval of k right answers of n, as the gate calculates it. */
export class Wilson {
  static interval(k: number, n: number): { lower: number; upper: number } {
    if (n === 0) return { lower: 0, upper: 1 };
    const p = k / n;
    const z2 = Z * Z;
    const centre = (p + z2 / (2 * n)) / (1 + z2 / n);
    const half = (Z * Math.sqrt((p * (1 - p)) / n + z2 / (4 * n * n))) / (1 + z2 / n);
    return { lower: Math.max(0, centre - half), upper: Math.min(1, centre + half) };
  }
}
