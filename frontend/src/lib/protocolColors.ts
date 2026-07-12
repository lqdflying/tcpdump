const PROTOCOL_TEXT_CLASSES: Readonly<Record<string, string>> = {
  TCP: "text-protocol-tcp",
  UDP: "text-protocol-udp",
  ICMP: "text-protocol-icmp",
  HTTP: "text-protocol-http",
  HTTPS: "text-protocol-tls",
  TLS: "text-protocol-tls",
  DNS: "text-protocol-dns",
  SSH: "text-protocol-ssh",
};

export function getProtocolTextClass(
  protocol: string,
  fallbackClass = "text-panel-text",
): string {
  return PROTOCOL_TEXT_CLASSES[protocol.toUpperCase()] ?? fallbackClass;
}
