/**
 * Startup timeline: one mark per stage, measured from navigation start.
 * Read it in the browser's Performance panel (`pebble:` measures) or the one summary line.
 */
export const startupStages = [
  'status',
  'session',
  'app',
  'ticket',
  'connected',
  'roster',
  'ready',
] as const;
export type StartupStage = (typeof startupStages)[number];

export interface StartupClock {
  now(): number;
  mark(name: string): void;
  measure(name: string, end: number): void;
  serverTime(operation: string): number | undefined;
  report(line: string): void;
}

export class StartupTimeline {
  readonly #reached = new Map<StartupStage, number>();
  #done = false;

  constructor(private readonly clock: StartupClock) {}

  /** Records the first time a stage is reached. Later repeats (reconnects) are ignored. */
  mark(stage: StartupStage) {
    if (this.#done || this.#reached.has(stage)) return;
    this.#reached.set(stage, this.clock.now());
    this.clock.mark(`pebble:${stage}`);
    if (stage === 'ready') this.#finish();
  }

  get stages(): ReadonlyMap<StartupStage, number> {
    return this.#reached;
  }

  #finish() {
    this.#done = true;
    const parts: string[] = [];
    for (const stage of startupStages) {
      const at = this.#reached.get(stage);
      if (at === undefined) continue;
      this.clock.measure(`pebble:${stage}`, at);
      parts.push(`${stage} ${Math.round(at)}ms`);
    }
    const server = this.clock.serverTime('workspace.snapshot');
    if (server !== undefined) parts.push(`snapshot server ${Math.round(server)}ms`);
    this.clock.report(`Pebble startup: ${parts.join(' · ')}`);
  }
}

/** Bridge responses name their operation and duration in Server-Timing. */
function bridgeServerTime(operation: string): number | undefined {
  const entries = performance.getEntriesByType('resource') as PerformanceResourceTiming[];
  for (const entry of entries) {
    const metric = entry.serverTiming?.find(
      (timing) => timing.name === 'bridge' && timing.description === operation,
    );
    if (metric) return metric.duration;
  }
  return undefined;
}

const browserClock: StartupClock = {
  now: () => performance.now(),
  mark: (name) => performance.mark(name),
  measure: (name, end) => performance.measure(name, { start: 0, end }),
  serverTime: bridgeServerTime,
  report: (line) => console.info(line),
};

export const startupTimeline = new StartupTimeline(
  typeof performance === 'undefined'
    ? { now: () => 0, mark() {}, measure() {}, serverTime: () => undefined, report() {} }
    : browserClock,
);
