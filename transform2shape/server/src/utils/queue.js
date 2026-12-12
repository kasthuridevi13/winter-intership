/** Tiny in-process job queue with bounded concurrency (swap for BullMQ/Redis in production scale-out). */
export class JobQueue {
  constructor(concurrency = 2) {
    this.concurrency = concurrency;
    this.running = 0;
    this.pending = [];
  }

  push(task) {
    this.pending.push(task);
    this.#drain();
  }

  #drain() {
    while (this.running < this.concurrency && this.pending.length) {
      const task = this.pending.shift();
      this.running += 1;
      Promise.resolve()
        .then(task)
        .catch((err) => console.error('Job error:', err))
        .finally(() => {
          this.running -= 1;
          this.#drain();
        });
    }
  }

  get size() {
    return this.pending.length + this.running;
  }
}
