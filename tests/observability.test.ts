import { describe, expect, it, vi } from "vitest";
import { ConsoleObservabilitySink, MemoryObservabilitySink } from "../src/index.js";

describe("observability sinks", () => {
  it("stores memory events", () => {
    const sink = new MemoryObservabilitySink();
    sink.emit({
      type: "transaction_retry",
      reason: "timeout",
      attempt: 1
    });

    expect(sink.events).toHaveLength(1);
  });

  it("writes console events as JSON", () => {
    const spy = vi.spyOn(console, "log").mockImplementation(() => undefined);
    new ConsoleObservabilitySink().emit({
      type: "transaction_confirmed",
      signature: "abc",
      slot: 123
    });

    expect(spy).toHaveBeenCalledOnce();
    expect(String(spy.mock.calls[0][0])).toContain("transaction_confirmed");
    spy.mockRestore();
  });
});
