import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

vi.mock("../services/api", () => {
  const api = {
    get: vi.fn(),
    getAll: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  };
  return { default: api };
});

import api from "../services/api";
import AIAssistant from "../pages/AIAssistant";

function jsonResponse(payload, ok = true, status = 200) {
  return Promise.resolve({
    ok,
    status,
    json: () => Promise.resolve(payload),
  });
}

async function ask(text) {
  const user = userEvent.setup();
  render(<AIAssistant />);
  await user.type(screen.getByLabelText("Message CampusMind AI"), text);
  await user.click(screen.getByLabelText("Send message"));
}

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("AIAssistant", () => {
  it("uses the API answer when the server responds", async () => {
    api.post.mockResolvedValue({ data: { answer: "From the server" } });
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    await ask("Explain credit hours");

    expect(await screen.findByText("From the server")).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("falls back to the public provider when the API returns 503", async () => {
    api.post.mockRejectedValue({ response: { status: 503, data: { detail: "The AI service is temporarily unavailable." } } });
    const fetchMock = vi.fn(() => jsonResponse({ choices: [{ message: { content: "From the fallback" } }] }));
    vi.stubGlobal("fetch", fetchMock);

    await ask("Hii");

    expect(await screen.findByText("From the fallback")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toContain("pollinations");
    expect(options.method).toBe("POST");
    expect(JSON.parse(options.body).messages.at(-1).content).toBe("Hii");
  });

  it("shows the API error when the fallback also fails", async () => {
    api.post.mockRejectedValue({ response: { status: 503, data: { detail: "The AI service is temporarily unavailable." } } });
    vi.stubGlobal("fetch", vi.fn(() => jsonResponse({}, false, 429)));

    await ask("Hii");

    expect(await screen.findByRole("alert")).toHaveTextContent("The AI service is temporarily unavailable.");
  });

  it("does not bypass the API on authentication errors", async () => {
    api.post.mockRejectedValue({ response: { status: 401, data: { detail: "Authentication credentials were not provided." } } });
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    await ask("Hii");

    expect(await screen.findByRole("alert")).toHaveTextContent("Authentication credentials");
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
