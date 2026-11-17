import { CHAT_LIMITS, type ChatMessage, type ChatReply } from "@/lib/chat/types";
import { useChatStore } from "@/store/chat-store";
import { ApiError, api, uid } from "./api";

/** Sends the customer's message to the bot and adds both sides to the conversation. */
export async function sendBotMessage(raw: string): Promise<void> {
  const text = raw.trim().slice(0, CHAT_LIMITS.userMessage);
  const store = useChatStore.getState();
  if (!text || store.typing) return;

  const userMessage: ChatMessage = { id: uid(), role: "user", text, at: Date.now() };
  // History for the bot: recent real turns only (no local error notes), starting with the customer.
  const history = [...store.messages.filter((m) => !m.error), userMessage]
    .slice(-CHAT_LIMITS.history)
    .map((m) => ({
      role: m.role,
      content: m.role === "assistant" ? m.text.slice(0, CHAT_LIMITS.assistantMessage) : m.text,
    }));
  while (history.length > 1 && history[0].role !== "user") history.shift();

  store.addMessage(userMessage);
  store.setTyping(true);

  try {
    const reply = await api<ChatReply>("POST", "/api/chat", {
      messages: history,
      path: window.location.pathname,
    });
    useChatStore.getState().addMessage({
      id: uid(),
      role: "assistant",
      text: reply.text,
      products: reply.products,
      links: reply.links,
      suggestions: reply.suggestions,
      handoff: reply.handoff,
      at: Date.now(),
    });
    if (reply.openCare) useChatStore.getState().setStep("care");
  } catch (error) {
    useChatStore.getState().addMessage({
      id: uid(),
      role: "assistant",
      text:
        error instanceof ApiError && error.status !== 0 && error.status < 500
          ? `${error.message} If you need help right now, our team is happy to help.`
          : "Sorry, I couldn't reply just now. Please try again in a moment, or talk to our team.",
      handoff: true,
      error: true,
      at: Date.now(),
    });
  } finally {
    useChatStore.getState().setTyping(false);
  }
}
