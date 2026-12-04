import { afterEach, describe, expect, it, vi } from "vitest";
import { AUTH_ROLE_KEY, AUTH_TOKEN_KEY } from "@/components/ui/nav-config";
import { handleSessionExpired, sessionExpiredError } from "./session-expired";

function stubBrowser() {
  const store = new Map<string, string>();
  const cookies: string[] = [];
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  });
  vi.stubGlobal("document", { cookie: "" });
  Object.defineProperty(globalThis.document, "cookie", {
    get: () => "",
    set: (v: string) => void cookies.push(v),
  });
  const replace = vi.fn();
  vi.stubGlobal("window", { location: { replace } });
  return { store, cookies, replace };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("handleSessionExpired", () => {
  it("clears the stored session and sends the user to /login", () => {
    const { store, cookies, replace } = stubBrowser();
    store.set(AUTH_TOKEN_KEY, "dead-token");
    store.set(AUTH_ROLE_KEY, "trainer");

    handleSessionExpired();

    expect(store.has(AUTH_TOKEN_KEY)).toBe(false);
    expect(store.has(AUTH_ROLE_KEY)).toBe(false);
    expect(cookies.some((c) => c.startsWith(`${AUTH_TOKEN_KEY}=;`))).toBe(true);
    expect(cookies.some((c) => c.startsWith(`${AUTH_ROLE_KEY}=;`))).toBe(true);
    expect(replace).toHaveBeenCalledWith("/login?expired=1");
  });

  it("returns an error that tells the user why they were redirected", () => {
    stubBrowser();
    const error = sessionExpiredError();
    expect(error).toBeInstanceOf(Error);
    expect(error.message).toMatch(/session expired/i);
  });
});
