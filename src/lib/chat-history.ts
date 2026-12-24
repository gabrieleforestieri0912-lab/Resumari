/**
 * Cronologia della conversazione inviata al modello.
 *
 * Senza cronologia ogni domanda arrivava al modello da sola: "spiegami meglio
 * il secondo punto" non aveva nessun "secondo punto" a cui riferirsi.
 *
 * Modulo senza import server-only: il client costruisce la cronologia con
 * `toChatHistory`, il server la ripulisce con `sanitizeChatHistory` (mai
 * fidarsi dei limiti applicati dal client).
 */

export type HistoryTurn = { role: 'user' | 'assistant'; content: string }

/** Messaggi precedenti inviati al modello (domande e risposte). */
export const HISTORY_MAX_TURNS = 8
/** Caratteri massimi per messaggio: le risposte lunghe vengono accorciate. */
export const HISTORY_MAX_CHARS_PER_TURN = 2000

type ChatMessageLike = { sender?: unknown; text?: unknown }

function clip(text: string): string {
  const trimmed = text.trim()
  return trimmed.length > HISTORY_MAX_CHARS_PER_TURN
    ? `${trimmed.slice(0, HISTORY_MAX_CHARS_PER_TURN - 1)}…`
    : trimmed
}

/** Ultimi messaggi della chat nel formato del modello (lato client). */
export function toChatHistory(messages: ChatMessageLike[] | null | undefined): HistoryTurn[] {
  const turns: HistoryTurn[] = []
  for (const m of messages || []) {
    if (typeof m?.text !== 'string' || !m.text.trim()) continue
    // Nella chat le risposte dell'AI hanno `sender: "system"`.
    const role = m.sender === 'user' ? 'user' : m.sender === 'system' || m.sender === 'ai' ? 'assistant' : null
    if (role) turns.push({ role, content: clip(m.text) })
  }
  return turns.slice(-HISTORY_MAX_TURNS)
}

/** Valida la cronologia ricevuta dal client (lato server). */
export function sanitizeChatHistory(input: unknown): HistoryTurn[] {
  let value = input
  if (typeof value === 'string') {
    try {
      value = JSON.parse(value)
    } catch {
      return []
    }
  }
  if (!Array.isArray(value)) return []
  const turns: HistoryTurn[] = []
  for (const item of value) {
    const role = (item as { role?: unknown })?.role
    const content = (item as { content?: unknown })?.content
    if ((role === 'user' || role === 'assistant') && typeof content === 'string' && content.trim()) {
      turns.push({ role, content: clip(content) })
    }
  }
  return turns.slice(-HISTORY_MAX_TURNS)
}

/**
 * Per rigenerare una risposta: la domanda da rifare e la chat senza quello
 * scambio. I messaggi successivi restano. `null` se prima non c'è una domanda.
 */
export function splitForRegenerate<T extends { id?: unknown; sender?: unknown }>(
  messages: T[],
  answerId: unknown,
): { question: T; rest: T[] } | null {
  const answerIdx = messages.findIndex((m) => m.id === answerId);
  for (let i = answerIdx - 1; i >= 0; i--) {
    if (messages[i].sender !== "user") continue;
    return { question: messages[i], rest: [...messages.slice(0, i), ...messages.slice(answerIdx + 1)] };
  }
  return null;
}
