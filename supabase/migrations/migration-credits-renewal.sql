-- Ricarica mensile dei crediti per i piani annuali.
--
-- Stripe avvisa solo quando incassa, cioè una volta l'anno: questa colonna
-- ricorda quando ricaricare i crediti nei mesi intermedi. Resta NULL per i
-- piani mensili (li ricarica il webhook) e per il piano gratuito.
--
-- Da applicare PRIMA di pubblicare il codice che la usa: senza la colonna il
-- webhook di Stripe risponde 500 e i piani pagati non si attivano.

ALTER TABLE public.users ADD COLUMN IF NOT EXISTS credits_renew_at TIMESTAMPTZ;

NOTIFY pgrst, 'reload schema';
