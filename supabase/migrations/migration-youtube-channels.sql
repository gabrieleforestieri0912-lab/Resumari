-- Canali YouTube collegati dagli utenti (Impostazioni → YouTube).
--
-- Si salvano solo i dati pubblici del canale letti al momento del
-- collegamento: nessun token Google viene conservato (è revocato subito dopo
-- la lettura). Per aggiornare i dati l'utente ricollega l'account.
CREATE TABLE IF NOT EXISTS youtube_channels (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  channel_id TEXT NOT NULL,
  title TEXT NOT NULL,
  custom_url TEXT,
  thumbnail_url TEXT,
  subscriber_count BIGINT,
  video_count BIGINT,
  connected_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, channel_id)
);

CREATE INDEX IF NOT EXISTS idx_youtube_channels_user_id ON youtube_channels(user_id);

-- Gestita solo dal service role: nessun accesso diretto dal browser.
ALTER TABLE youtube_channels ENABLE ROW LEVEL SECURITY;
