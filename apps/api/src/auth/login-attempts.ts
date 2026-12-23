const WINDOW_MS = 15 * 60_000;
const MAX_FAILURES = 5;
const PRUNE_ABOVE = 1000;

/** Failed logins per identifier over a sliding window. In memory: a restart clears it. */
export class LoginAttempts {
  private readonly failures = new Map<string, number[]>();

  constructor(private readonly now: () => number = Date.now) {}

  fail(key: string): void {
    const recent = this.recent(key);
    recent.push(this.now());
    this.failures.set(key, recent);
    if (this.failures.size > PRUNE_ABOVE) this.prune();
  }

  reset(key: string): void {
    this.failures.delete(key);
  }

  /** Milliseconds before a new attempt is accepted; 0 when attempts are allowed. */
  retryAfterMs(key: string): number {
    const recent = this.recent(key);
    if (recent.length < MAX_FAILURES) return 0;
    return recent[recent.length - MAX_FAILURES] + WINDOW_MS - this.now();
  }

  private recent(key: string): number[] {
    const limit = this.now() - WINDOW_MS;
    return (this.failures.get(key) ?? []).filter((time) => time > limit);
  }

  private prune(): void {
    for (const key of this.failures.keys()) {
      const recent = this.recent(key);
      if (recent.length === 0) this.failures.delete(key);
      else this.failures.set(key, recent);
    }
  }
}
