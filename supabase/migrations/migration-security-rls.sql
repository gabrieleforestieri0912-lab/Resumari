-- Chiusura delle tabelle all'accesso diretto dal browser.
--
-- Il server usa sempre la service role, che ignora RLS e permessi. La chiave
-- pubblica (anon) serve solo al login Supabase in /auth/callback e non deve
-- poter leggere o scrivere nessuna tabella dell'app.
--
-- Applicata in produzione il 13 dicembre 2026: api_keys e transcripts avevano
-- la RLS spenta e la chiave pubblica poteva inserirvi righe (per esempio una
-- chiave API valida per l'account di un altro utente).
--
-- Da eseguire dopo tutte le altre migration; si può rieseguire.

ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chats ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.verification_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transcripts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.api_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rate_limits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mcp_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.youtube_channels ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.nextauth_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.nextauth_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.nextauth_verification_tokens ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.users, public.chats, public.messages, public.verification_codes,
  public.transcripts, public.api_keys, public.rate_limits, public.mcp_jobs,
  public.youtube_channels, public.nextauth_accounts, public.nextauth_sessions,
  public.nextauth_verification_tokens
  FROM anon, authenticated;

NOTIFY pgrst, 'reload schema';
