/**
 * Recupero password via email: spento finché non c'è un dominio verificato in
 * Resend, altrimenti chi lo usa aspetta un messaggio che non arriva.
 */
export const PASSWORD_RESET_ENABLED = process.env.NEXT_PUBLIC_PASSWORD_RESET_ENABLED === 'true'
