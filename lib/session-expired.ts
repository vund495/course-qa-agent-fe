import { AUTH_ROLE_KEY, AUTH_TOKEN_KEY } from "@/components/ui/nav-config";
import { clearClassCache } from "@/lib/class-cache";
import { clearChatSessionCache } from "@/lib/chat-session-cache";

/**
 * A 401 means the stored token is dead, so retrying the same call can never
 * succeed. Drop the session and send the user to /login, which explains why.
 */
export function handleSessionExpired(): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem(AUTH_TOKEN_KEY);
  localStorage.removeItem(AUTH_ROLE_KEY);
  clearClassCache();
  clearChatSessionCache();
  document.cookie = `${AUTH_ROLE_KEY}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;`;
  document.cookie = `${AUTH_TOKEN_KEY}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;`;
  // Full reload, not router.push: the dead token is still in React state and
  // every mounted fetch would keep failing until the app remounts.
  window.location.replace("/login?expired=1");
}

/** For call sites that only need to throw after the redirect is under way. */
export function sessionExpiredError(): Error {
  handleSessionExpired();
  return new Error("Your session expired. Redirecting to sign in…");
}
