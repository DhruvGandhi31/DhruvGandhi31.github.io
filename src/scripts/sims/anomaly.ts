/** netflow-sentry's spike detector, ported line for line from collector/anomaly.py.
 *  Each host gets its own moving average, and a batch far outside it is flagged. */
export interface Score { baseline: number; zscore: number; kind: '' | 'spike' | 'drop' }

export class Baseline {
  private mean = 0;
  private variance = 0;
  private batches = 0;
  private readonly threshold: number;
  private readonly alpha: number;
  private readonly warmup: number;

  constructor(threshold = 4, alpha = 0.1, warmup = 12) {
    this.threshold = threshold;
    this.alpha = alpha;
    this.warmup = warmup;
  }

  observe(value: number): Score {
    if (!this.batches) {
      this.mean = value;
      this.batches = 1;
      return { baseline: value, zscore: 0, kind: '' };
    }
    const baseline = this.mean;
    const std = Math.max(Math.sqrt(this.variance), 0.05 * baseline, 1);
    const zscore = (value - baseline) / std;
    const warm = this.batches >= this.warmup;
    const kind = warm && Math.abs(zscore) > this.threshold ? (zscore > 0 ? 'spike' : 'drop') : '';
    let delta = value - baseline;
    // One outlier can't drag the average far, so it can't hide the next one.
    if (warm) delta = Math.max(-this.threshold * std, Math.min(this.threshold * std, delta));
    this.mean += this.alpha * delta;
    this.variance = (1 - this.alpha) * (this.variance + this.alpha * delta ** 2);
    this.batches++;
    return { baseline, zscore, kind };
  }
}
