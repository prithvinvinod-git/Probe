export class JobQueue {
  private active = 0;
  private readonly pending: Array<() => void> = [];
  private closed = false;

  constructor(private readonly concurrency = 2) {}

  async run<T>(task: () => Promise<T>): Promise<T> {
    if (this.closed) throw new Error('JobQueue is closed');
    if (this.active >= this.concurrency) {
      await new Promise<void>((resolve) => this.pending.push(resolve));
    }
    if (this.closed) throw new Error('JobQueue is closed');
    this.active += 1;
    try {
      return await task();
    } finally {
      this.active -= 1;
      this.pending.shift()?.();
    }
  }

  get size(): number {
    return this.active + this.pending.length;
  }

  close(): void {
    this.closed = true;
    while (this.pending.length > 0) this.pending.shift()?.();
  }
}
