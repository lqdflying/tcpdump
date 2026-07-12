import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, act, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { CapturePage } from "@/pages/Capture";
import { createMockCapture } from "../test-setup";

// Mock API client
const mockApiGet = vi.fn();
const mockGetPackets = vi.fn().mockResolvedValue({ items: [], total: 0, offset: 0, limit: 200 });
const mockGetSessionPackets = vi.fn().mockResolvedValue({ items: [], total: 0, offset: 0, limit: 100, src_geo: { country: null, country_code: null, country_flag: null }, dst_geo: { country: null, country_code: null, country_flag: null } });
const mockGetAllPacketIndices = vi.fn().mockResolvedValue([]);
const mockGetAllSessionPacketIndices = vi.fn().mockResolvedValue([]);
const mockGetStatistics = vi.fn().mockResolvedValue(null);
const mockStreamExplainPackets = vi.fn();

vi.mock("@/api/client", () => ({
  api: {
    get: (...args: any[]) => mockApiGet(...args),
  },
  getPackets: (...args: any[]) => mockGetPackets(...args),
  getAllPacketIndices: (...args: any[]) => mockGetAllPacketIndices(...args),
  getSessionPackets: (...args: any[]) => mockGetSessionPackets(...args),
  getAllSessionPacketIndices: (...args: any[]) => mockGetAllSessionPacketIndices(...args),
  getPacketDetail: vi.fn().mockResolvedValue(null),
  getStatistics: (...args: any[]) => mockGetStatistics(...args),
  packetsExportUrl: vi.fn().mockReturnValue("/api/captures/test/export?format=csv"),
  streamExplainPackets: (...args: any[]) => mockStreamExplainPackets(...args),
}));

// Mock store
import { useCaptureStore, useAIDockStore, useThemeStore } from "@/lib/store";

function renderCapturePage(captureId = "test-capture-id") {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter
        initialEntries={[`/captures/${captureId}`]}
        future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
      >
        <Routes>
          <Route path="/captures/:id" element={<CapturePage />} />
          <Route path="/" element={<div>Dashboard</div>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe("CapturePage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useCaptureStore.setState({
      selectedPacketIdx: null,
      selectedIndices: [],
      lastClickedIdx: null,
      filterProto: "",
      connectionFilter: null,
    });
    useAIDockStore.setState({ aiDockOpen: false, aiPoppedOut: false });
    useThemeStore.getState().setTheme("dark");
    mockGetPackets.mockResolvedValue({ items: [], total: 0, offset: 0, limit: 200 });
    mockGetAllPacketIndices.mockResolvedValue([]);
    mockGetAllSessionPacketIndices.mockResolvedValue([]);
    mockGetStatistics.mockResolvedValue(null);
    mockGetSessionPackets.mockResolvedValue({
      items: [],
      total: 0,
      offset: 0,
      limit: 100,
      src_geo: { country: null, country_code: null, country_flag: null },
      dst_geo: { country: null, country_code: null, country_flag: null },
    });
    // Default: capture is in ready state
    mockApiGet.mockResolvedValue({
      data: createMockCapture({ status: "ready", filename: "test.pcap", packet_count: 42 }),
    });
  });

  it("shows parsing state for non-ready capture", async () => {
    mockApiGet.mockResolvedValue({
      data: createMockCapture({ status: "parsing", packet_count: 0 }),
    });
    await act(async () => {
      renderCapturePage();
    });
    await screen.findByText(/parsing packet capture/i);
    expect(screen.getByText(/parsing packet capture/i)).toBeInTheDocument();
  });

  it("shows failed state for failed capture", async () => {
    mockApiGet.mockResolvedValue({
      data: createMockCapture({ status: "failed" }),
    });
    await act(async () => {
      renderCapturePage();
    });
    await screen.findByText(/parsing failed/i);
    expect(screen.getByText(/parsing failed/i)).toBeInTheDocument();
  });

  it("renders packets view mode when capture is ready", async () => {
    await act(async () => {
      renderCapturePage();
    });
    await screen.findByText("test.pcap");
    expect(screen.getByText("test.pcap")).toBeInTheDocument();
  });

  it("shows view mode toggle buttons", async () => {
    await act(async () => {
      renderCapturePage();
    });
    expect(await screen.findByText("Packets")).toBeInTheDocument();
    expect(screen.getByText("Statistics")).toBeInTheDocument();
  });

  it("changes the selected theme from the capture toolbar", async () => {
    await act(async () => {
      renderCapturePage();
    });

    const themeSelect = await screen.findByLabelText("Theme");
    fireEvent.change(themeSelect, { target: { value: "obsidian" } });

    expect(useThemeStore.getState().theme).toBe("obsidian");
    expect(document.documentElement.getAttribute("data-theme")).toBe("obsidian");
    expect(localStorage.getItem("pcapgo-theme")).toBe("obsidian");
  });

  it("shows protocol filter dropdown in packets view", async () => {
    await act(async () => {
      renderCapturePage();
    });
    const select = screen.getByLabelText("Filter by protocol");
    expect(select).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "DHCP" })).toHaveValue("dhcp");
    expect(screen.getByRole("option", { name: "NTP" })).toHaveValue("ntp");
    expect(screen.getByRole("option", { name: "NetBIOS" })).toHaveValue("netbios");
    expect(screen.getByRole("option", { name: "RADIUS" })).toHaveValue("radius");
  });

  it("shows the packet search box and CSV export link in packets view", async () => {
    await act(async () => {
      renderCapturePage();
    });
    expect(await screen.findByLabelText("Search packets")).toBeInTheDocument();
    expect(screen.getByLabelText("Export packets as CSV")).toBeInTheDocument();
  });

  it("updates the search box value as the user types", async () => {
    await act(async () => {
      renderCapturePage();
    });
    const input = (await screen.findByLabelText("Search packets")) as HTMLInputElement;
    await act(async () => {
      fireEvent.change(input, { target: { value: "10.0.0.5" } });
    });
    expect(input.value).toBe("10.0.0.5");
  });

  it("shows pagination controls in packets view", async () => {
    await act(async () => {
      renderCapturePage();
    });
    expect(await screen.findByText(/Page 1 of/)).toBeInTheDocument();
    expect(screen.getByLabelText("Packets per page")).toBeInTheDocument();
    expect(screen.getByLabelText("Previous page")).toBeInTheDocument();
    expect(screen.getByLabelText("Next page")).toBeInTheDocument();
  });

  it("shows a labeled accessible AI Tools button", async () => {
    await act(async () => {
      renderCapturePage();
    });
    await screen.findByText("test.pcap");
    const toggleBtn = screen.getByRole("button", { name: "AI Tools" });
    expect(toggleBtn).toHaveAttribute("title", "Open AI Tools panel");
    expect(toggleBtn).toHaveAttribute("aria-expanded", "false");
    expect(toggleBtn).toHaveAttribute("aria-controls", "capture-ai-tools-panel");
  });

  it("updates AI Tools expanded state when the panel opens", async () => {
    await act(async () => {
      renderCapturePage();
    });
    await screen.findByText("test.pcap");
    const toggleBtn = screen.getByRole("button", { name: "AI Tools" });
    await act(async () => {
      fireEvent.click(toggleBtn);
    });
    expect(toggleBtn).toHaveAttribute("aria-expanded", "true");
    expect(toggleBtn).toHaveAttribute("title", "Close AI Tools panel");
    expect(document.getElementById("capture-ai-tools-panel")).toBeInTheDocument();
  });

  it("selects all packets matching the active protocol and search filters", async () => {
    mockGetAllPacketIndices.mockResolvedValue([901, 12, 350, 12]);

    await act(async () => {
      renderCapturePage();
    });
    await screen.findByText("test.pcap");

    fireEvent.change(screen.getByLabelText("Filter by protocol"), {
      target: { value: "tcp" },
    });
    fireEvent.change(screen.getByLabelText("Search packets"), {
      target: { value: "reset" },
    });

    await waitFor(() => {
      expect(mockGetPackets).toHaveBeenCalledWith(
        "test-capture-id",
        0,
        100,
        "tcp",
        "reset",
      );
    });

    fireEvent.keyDown(screen.getByRole("grid", { name: "Packet list" }), {
      key: "a",
      ctrlKey: true,
    });

    await waitFor(() => {
      expect(mockGetAllPacketIndices).toHaveBeenCalledWith(
        "test-capture-id",
        "tcp",
        "reset",
      );
      expect(useCaptureStore.getState().selectedIndices).toEqual([12, 350, 901]);
      expect(useCaptureStore.getState().selectedPacketIdx).toBe(12);
    });
  });

  it("allows a new bulk selection after the active filter changes", async () => {
    let resolveFirstRequest: ((indices: number[]) => void) | undefined;
    const firstRequest = new Promise<number[]>((resolve) => {
      resolveFirstRequest = resolve;
    });
    mockGetAllPacketIndices
      .mockReturnValueOnce(firstRequest)
      .mockResolvedValueOnce([8, 3]);

    await act(async () => {
      renderCapturePage();
    });
    await screen.findByText("test.pcap");

    const packetGrid = screen.getByRole("grid", { name: "Packet list" });
    fireEvent.keyDown(packetGrid, { key: "a", ctrlKey: true });
    await waitFor(() => {
      expect(mockGetAllPacketIndices).toHaveBeenCalledTimes(1);
    });

    fireEvent.change(screen.getByLabelText("Filter by protocol"), {
      target: { value: "tcp" },
    });
    fireEvent.keyDown(screen.getByRole("grid", { name: "Packet list" }), {
      key: "a",
      ctrlKey: true,
    });

    await waitFor(() => {
      expect(mockGetAllPacketIndices).toHaveBeenCalledTimes(2);
      expect(useCaptureStore.getState().selectedIndices).toEqual([3, 8]);
    });

    resolveFirstRequest?.([99]);
    await act(async () => {
      await firstRequest;
    });
    expect(useCaptureStore.getState().selectedIndices).toEqual([3, 8]);
  });

  it("surfaces the backend error when Explain fails (e.g. LLM not configured)", async () => {
    // Simulate the 400 "LLM is not configured on this server" path: the
    // streamExplainPackets helper reads the response body and forwards the
    // backend detail to onError. Previously CapturePage passed no onError,
    // so the spinner just vanished with no user-visible message.
    mockStreamExplainPackets.mockImplementation(
      async (_captureId: string, _indices: number[], opts: any) => {
        opts.onError("LLM is not configured on this server");
      },
    );

    await act(async () => {
      renderCapturePage();
    });
    await screen.findByText("test.pcap");

    await act(async () => {
      useCaptureStore.setState({
        selectedPacketIdx: 0,
        selectedIndices: [0],
        lastClickedIdx: 0,
      });
    });

    const explainBtn = await screen.findByLabelText("Explain selected packets");
    await act(async () => {
      fireEvent.click(explainBtn);
    });

    expect(
      await screen.findByText("LLM is not configured on this server"),
    ).toBeInTheDocument();
  });

  it("filters by a selected session tuple and clears back to normal packet controls", async () => {
    mockGetStatistics.mockResolvedValue({
      capture_id: "test-capture-id",
      packet_count: 42,
      duration: 1,
      protocols: [],
      endpoints: [],
      conversations: [
        {
          id: "conv-1",
          proto: "tcp",
          src_ip: "10.0.0.1",
          src_port: 443,
          dst_ip: "10.0.0.2",
          dst_port: 54321,
          packet_count: 12,
          byte_count: 1200,
          start_ts: 0,
          end_ts: 1,
          app_protocol: "TLS",
          flags_summary: "SYN,ACK",
        },
      ],
      io_buckets: [],
      ip_stats: [],
      proto_stats: [],
      country_stats: [],
      bucket_seconds: 1,
      metric: "packets",
    });
    mockGetSessionPackets.mockResolvedValue({
      items: [],
      total: 12,
      offset: 0,
      limit: 100,
      src_geo: { country: null, country_code: null, country_flag: null },
      dst_geo: { country: null, country_code: null, country_flag: null },
    });
    mockGetAllSessionPacketIndices.mockResolvedValue([33, 7, 18]);

    await act(async () => {
      renderCapturePage();
    });

    await act(async () => {
      fireEvent.click(await screen.findByText("Statistics"));
    });
    await act(async () => {
      fireEvent.click(await screen.findByText("Conversations"));
    });
    await act(async () => {
      fireEvent.click((await screen.findAllByText("Session"))[0]);
    });
    await act(async () => {
      fireEvent.click(await screen.findByText("Filter packets"));
    });

    expect(await screen.findByText("10.0.0.1:443 ↔ 10.0.0.2:54321 (TLS)")).toBeInTheDocument();
    expect(mockGetSessionPackets).toHaveBeenCalledWith("test-capture-id", {
      src_ip: "10.0.0.1",
      src_port: 443,
      dst_ip: "10.0.0.2",
      dst_port: 54321,
      proto: "tcp",
      offset: 0,
      limit: 100,
    });
    expect(screen.getByLabelText("Search packets")).toBeDisabled();
    expect(screen.getByLabelText("Filter by protocol")).toBeDisabled();
    expect(screen.queryByLabelText("Export packets as CSV")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "AI Tools" })).toHaveAttribute(
      "aria-expanded",
      "false",
    );

    fireEvent.keyDown(screen.getByRole("grid", { name: "Packet list" }), {
      key: "a",
      metaKey: true,
    });

    await waitFor(() => {
      expect(mockGetAllSessionPacketIndices).toHaveBeenCalledWith(
        "test-capture-id",
        {
          src_ip: "10.0.0.1",
          src_port: 443,
          dst_ip: "10.0.0.2",
          dst_port: 54321,
          proto: "tcp",
        },
      );
      expect(mockGetAllPacketIndices).not.toHaveBeenCalled();
      expect(useCaptureStore.getState().selectedIndices).toEqual([7, 18, 33]);
      expect(useCaptureStore.getState().selectedPacketIdx).toBe(7);
    });

    await act(async () => {
      fireEvent.click(screen.getByLabelText("Clear connection filter"));
    });

    expect(screen.queryByText("10.0.0.1:443 ↔ 10.0.0.2:54321 (TLS)")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Search packets")).not.toBeDisabled();
    expect(screen.getByLabelText("Filter by protocol")).not.toBeDisabled();
    expect(screen.getByLabelText("Export packets as CSV")).toBeInTheDocument();
    expect(mockGetPackets).toHaveBeenCalledWith("test-capture-id", 0, 100, "", "");
  });
});
