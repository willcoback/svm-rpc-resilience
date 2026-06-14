import type { ObservabilitySink, ReliabilityEvent } from "./types.js";

export class MemoryObservabilitySink implements ObservabilitySink {
  readonly events: ReliabilityEvent[] = [];

  emit(event: ReliabilityEvent): void {
    this.events.push(event);
  }
}

export class ConsoleObservabilitySink implements ObservabilitySink {
  emit(event: ReliabilityEvent): void {
    console.log(JSON.stringify({ ts: new Date().toISOString(), ...event }));
  }
}
