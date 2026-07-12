import { describe, expect, it } from "vitest";
import { getProtocolTextClass } from "@/lib/protocolColors";

describe("getProtocolTextClass", () => {
  it.each([
    ["TCP", "text-protocol-tcp"],
    ["udp", "text-protocol-udp"],
    ["Icmp", "text-protocol-icmp"],
    ["HTTP", "text-protocol-http"],
    ["https", "text-protocol-tls"],
    ["TLS", "text-protocol-tls"],
    ["dns", "text-protocol-dns"],
    ["SSH", "text-protocol-ssh"],
  ])("maps %s to the semantic class %s", (protocol, expectedClass) => {
    expect(getProtocolTextClass(protocol)).toBe(expectedClass);
  });

  it("uses the provided fallback for unknown protocols", () => {
    expect(getProtocolTextClass("RADIUS", "text-panel-muted")).toBe(
      "text-panel-muted",
    );
  });
});
