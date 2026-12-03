export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, Math.max(0, ms));
  });
}

export class RateLimiter {
  private readonly timestamps: number[] = [];

  constructor(private readonly limitPerMinute: number) {}

  async acquire(): Promise<void> {
    const limit = Math.max(1, this.limitPerMinute);

    for (;;) {
      const now = Date.now();
      while (this.timestamps.length > 0 && now - this.timestamps[0] >= 60_000) {
        this.timestamps.shift();
      }

      if (this.timestamps.length < limit) {
        this.timestamps.push(now);
        return;
      }

      const waitMs = 60_000 - (now - this.timestamps[0]) + 25;
      await sleep(waitMs);
    }
  }
}
