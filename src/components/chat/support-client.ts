import type { SupportCustomer, SupportMessage } from "@/lib/chat/types";
import { useChatStore } from "@/store/chat-store";
import { ApiError, api, uid } from "./api";

/**
 * Browser side of the live chat with the DOGRI team. All calls go to this site's own
 * /api/support routes; the session token never reaches the browser.
 */

interface ThreadData {
  customer: SupportCustomer;
  conversation: { number: string; status: string } | null;
  messages: SupportMessage[];
  via: "support" | "account";
}

const state = () => useChatStore.getState();

/** Server messages in time order, then messages still being sent (or failed) in the order sent. */
function ordered(thread: SupportMessage[]): SupportMessage[] {
  const settled = thread.filter((m) => !m.pending && !m.failed);
  const local = thread.filter((m) => m.pending || m.failed);
  settled.sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
  return [...settled, ...local];
}

/** Adds messages we don't have yet. */
function mergeThread(existing: SupportMessage[], incoming: SupportMessage[]): SupportMessage[] {
  const known = new Set(existing.map((m) => m.id));
  const fresh = incoming.filter((m) => !known.has(m.id));
  return fresh.length === 0 ? existing : ordered([...existing, ...fresh]);
}

/** createdAt of the newest message the team's server has, for ?after= polling. */
export function lastServerTime(thread: SupportMessage[]): string | null {
  for (let i = thread.length - 1; i >= 0; i -= 1) {
    if (!thread[i].pending && !thread[i].failed) return thread[i].createdAt;
  }
  return null;
}

function signedOut() {
  state().resetSupport();
}

/** Finds out whether this visitor is already signed in (chat or account session) and loads the thread. */
export async function loadSession(): Promise<void> {
  const { support } = state();
  if (support.status === "checking") return;
  state().setSupport({ status: "checking" });
  try {
    const res = await api<{ data: ThreadData }>("GET", "/api/support/conversation");
    state().setSupport({ status: "ready", via: res.data.via, customer: res.data.customer });
    state().setThread(res.data.messages);
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      signedOut();
    } else {
      // Couldn't tell (offline, server hiccup): ask for the email code; it works either way.
      state().setSupport({ status: "guest", via: null, customer: null });
    }
  }
}

/** New team messages since the last one we have. Returns false when the session ended. */
export async function pollThread(): Promise<boolean> {
  const after = lastServerTime(state().thread);
  try {
    const res = await api<{ data: ThreadData }>(
      "GET",
      `/api/support/conversation${after ? `?after=${encodeURIComponent(after)}` : ""}`,
      undefined,
      15_000
    );
    state().updateThread((thread) => mergeThread(thread, res.data.messages));
    return true;
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      signedOut();
      return false;
    }
    return true; // a missed poll is fine; the next one catches up
  }
}

export async function requestCode(email: string): Promise<void> {
  await api("POST", "/api/support/auth/request-code", { email });
}

export async function verifyCode(email: string, code: string, name?: string): Promise<void> {
  const res = await api<{ data: { customer: SupportCustomer } }>("POST", "/api/support/auth/verify-code", {
    email,
    code,
    name: name || undefined,
  });
  state().setSupport({ status: "ready", via: "support", customer: res.data.customer });
  // A returning customer sees their earlier conversation.
  try {
    const thread = await api<{ data: ThreadData }>("GET", "/api/support/conversation");
    state().setThread(thread.data.messages);
  } catch {
    state().setThread([]);
  }
}

export async function signOutSupport(): Promise<void> {
  try {
    await api("POST", "/api/support/auth/sign-out", {});
  } catch {
    // The cookie is cleared server side even if this request is lost.
  }
  state().resetSupport();
}

function newClientId(): string {
  return `w${uid().replace(/[^A-Za-z0-9_-]/g, "")}`.slice(0, 48);
}

async function deliver(clientId: string, body: string): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await api<{ data: SupportMessage }>("POST", "/api/support/messages", {
      body,
      clientId,
      sourcePath: window.location.pathname,
    });
    state().updateThread((thread) => {
      const others = thread.filter((m) => m.clientId !== clientId);
      return ordered(others.some((m) => m.id === res.data.id) ? others : [...others, res.data]);
    });
    return { ok: true };
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) signedOut();
    state().updateThread((thread) =>
      thread.map((m) => (m.clientId === clientId ? { ...m, pending: false, failed: true } : m))
    );
    return {
      ok: false,
      error: error instanceof ApiError ? error.message : "Couldn't send your message. Please try again.",
    };
  }
}

/** Sends a message to the team. It shows in the thread straight away and is marked if it fails. */
export async function sendTeamMessage(body: string): Promise<{ ok: boolean; error?: string }> {
  const clientId = newClientId();
  const local: SupportMessage = {
    id: `local-${clientId}`,
    clientId,
    sender: "customer",
    senderName: null,
    body,
    createdAt: new Date().toISOString(),
    pending: true,
  };
  state().updateThread((thread) => [...thread, local]);
  return deliver(clientId, body);
}

/** Tries a failed message again with the same id, so it can't be posted twice. */
export async function retryTeamMessage(clientId: string): Promise<{ ok: boolean; error?: string }> {
  const message = state().thread.find((m) => m.clientId === clientId);
  if (!message) return { ok: false };
  state().updateThread((thread) =>
    thread.map((m) => (m.clientId === clientId ? { ...m, pending: true, failed: false } : m))
  );
  return deliver(clientId, message.body);
}
