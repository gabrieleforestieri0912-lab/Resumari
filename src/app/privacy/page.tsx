import Navbar from "../../components/Navbar";
import Footer from "../../components/Footer";
import Breadcrumb from "../../components/Breadcrumb";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Privacy Policy",
  description:
    "Quali dati raccoglie Resumari, perché, per quanto tempo li conserva e come chiederne la cancellazione. Informativa completa in italiano.",
  path: "/privacy",
});

export default function PrivacyPolicy() {
  return (
    <div className="min-h-screen bg-white dark:bg-zinc-950 text-gray-900 dark:text-gray-100">
      <Navbar />
      <main className="max-w-3xl mx-auto px-6 pt-28 pb-20">
        <Breadcrumb items={[{ label: "Home", href: "/" }, { label: "Privacy Policy" }]} className="mb-6" />
        <h1 className="text-4xl md:text-5xl font-black tracking-tight mb-4">
          Privacy{" "}
          <span className="bg-clip-text text-transparent bg-gradient-to-r from-purple-600 to-red-600">
            Policy
          </span>
        </h1>
        <p className="text-sm text-gray-400 dark:text-gray-500 mb-12">
          Ultimo aggiornamento: 13 dicembre 2026
        </p>

        <div className="space-y-10 text-gray-600 dark:text-gray-300 leading-relaxed">
          <section>
            <h2 className="text-xl font-bold text-gray-900 dark:text-gray-100 mb-3">
              1. Introduzione
            </h2>
            <p>
              Resumari (&quot;noi&quot;, &quot;nostro&quot;, &quot;la
              Piattaforma&quot;) si impegna a proteggere la privacy dei propri
              utenti. La presente Privacy Policy descrive come raccogliamo,
              utilizziamo, conserviamo e proteggiamo le informazioni personali
              quando utilizzi il nostro sito web, le nostre estensioni del
              browser e i servizi correlati.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-gray-900 dark:text-gray-100 mb-3">
              2. Informazioni che raccogliamo
            </h2>
            <p className="mb-3">Raccogliamo le seguenti tipologie di dati:</p>
            <ul className="list-disc pl-6 space-y-2">
              <li>
                <strong>Dati di registrazione:</strong> indirizzo email e
                password (salvata in forma crittografata) necessari per creare e
                gestire il tuo account.
              </li>
              <li>
                <strong>Dati di utilizzo:</strong> conversazioni, link video
                inviati e contenuti caricati sulla piattaforma per fornire i
                servizi di riassunto e analisi.
              </li>
              <li>
                <strong>Dati di pagamento:</strong> elaborati in modo sicuro
                tramite Stripe. Non conserviamo i dati della tua carta di
                credito sui nostri server.
              </li>
              <li>
                <strong>Dati tecnici:</strong> indirizzo IP, tipo di browser,
                sistema operativo e pagine visitate, raccolti automaticamente
                per migliorare il servizio.
              </li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-bold text-gray-900 dark:text-gray-100 mb-3">
              3. Come utilizziamo le informazioni
            </h2>
            <ul className="list-disc pl-6 space-y-2">
              <li>
                Fornire, mantenere e migliorare la Piattaforma e i suoi servizi.
              </li>
              <li>Gestire il tuo account e autenticare gli accessi.</li>
              <li>
                Elaborare i pagamenti e gestire gli abbonamenti tramite Stripe.
              </li>
              <li>
                Comunicare con te per inviare notifiche, aggiornamenti e
                assistenza.
              </li>
              <li>
                Analizzare l&apos;utilizzo della piattaforma per migliorare
                l&apos;esperienza utente.
              </li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-bold text-gray-900 dark:text-gray-100 mb-3">
              4. Conservazione dei dati
            </h2>
            <p>
              Conserviamo i tuoi dati personali per il tempo necessario a
              fornire i servizi richiesti e come richiesto dalla legge. Le
              conversazioni e i contenuti generati vengono conservati finché il
              tuo account è attivo. Puoi richiedere la cancellazione dei tuoi
              dati in qualsiasi momento tramite le impostazioni del profilo o
              contattandoci.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-gray-900 dark:text-gray-100 mb-3">
              5. Condivisione dei dati
            </h2>
            <p className="mb-3">
              Non vendiamo né affittiamo i tuoi dati personali a terzi.
              Condividiamo le informazioni solo nei seguenti casi:
            </p>
            <ul className="list-disc pl-6 space-y-2">
              <li>
                <strong>Fornitori di servizi:</strong> Supabase (database e autenticazione),
                Stripe (pagamenti), xKiro e Groq (elaborazione AI di testi e audio), Supadata (recupero delle trascrizioni: riceve solo l&apos;indirizzo del video), Resend (email),
                Vercel (hosting e, solo con il tuo consenso, misurazione anonima di visite e prestazioni)
                e Google (accesso con Google e, se lo colleghi, lettura dei tuoi canali YouTube), che
                operano sotto le rispettive politiche di privacy. Se scegli un modello AI locale, la trascrizione e le tue domande
                vengono inviate dal tuo browser direttamente al server sul tuo computer, senza passare
                dai fornitori AI di Resumari.
              </li>
              <li>
                <strong>Obblighi legali:</strong> quando richiesto dalla legge o
                per proteggere i nostri diritti.
              </li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-bold text-gray-900 dark:text-gray-100 mb-3">
              6. Sicurezza
            </h2>
            <p>
              Adottiamo misure di sicurezza tecniche e organizzative per
              proteggere i tuoi dati, tra cui crittografia delle password,
              connessioni HTTPS e accesso limitato ai dati da parte del
              personale autorizzato. Tuttavia, nessun metodo di trasmissione su
              Internet è completamente sicuro.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-gray-900 dark:text-gray-100 mb-3">
              7. I tuoi diritti (GDPR)
            </h2>
            <p className="mb-3">
              Se risiedi nell&apos;Unione Europea, hai il diritto di:
            </p>
            <ul className="list-disc pl-6 space-y-2">
              <li>Accedere ai tuoi dati personali.</li>
              <li>Richiedere la rettifica o la cancellazione dei dati.</li>
              <li>Portabilità dei dati.</li>
              <li>Opporti al trattamento dei dati.</li>
              <li>Revocare il consenso in qualsiasi momento.</li>
            </ul>
          </section>

          <section id="cookie" className="scroll-mt-28">
            <h2 className="text-xl font-bold text-gray-900 dark:text-gray-100 mb-3">
              8. Cookie e archiviazione nel browser
            </h2>
            <p className="mb-3">
              Non usiamo cookie di profilazione né cookie pubblicitari di terze parti.
            </p>
            <ul className="list-disc pl-6 space-y-2">
              <li>
                <strong>Tecnici, sempre attivi:</strong> il token di accesso, il tema, la lingua, le
                preferenze di esportazione e dell&apos;AI (impegno ed eventuale modello locale, con la
                sua chiave), le conversazioni salvate sul dispositivo e la tua scelta sui cookie restano
                nell&apos;archiviazione locale del browser. L&apos;accesso con Google
                usa i cookie di sessione di NextAuth, e il collegamento dell&apos;account YouTube usa
                un cookie tecnico di 10 minuti per verificare che a completarlo sia chi lo ha avviato.
                Servono al funzionamento del sito e non richiedono consenso.
              </li>
              <li>
                <strong>Misurazione, solo con consenso:</strong> se scegli &quot;Accetta&quot; nel banner,
                Vercel Web Analytics e Speed Insights raccolgono in forma anonima e aggregata le pagine
                visitate e i tempi di caricamento. Se rifiuti, o chiudi il banner, questi strumenti non
                vengono caricati.
              </li>
            </ul>
            <p className="mt-3">
              Puoi cambiare la tua scelta in qualsiasi momento dal link &quot;Preferenze cookie&quot; in
              fondo a ogni pagina. La scelta vale 12 mesi, poi il banner viene riproposto.
            </p>
          </section>

          <section id="youtube" className="scroll-mt-28">
            <h2 className="text-xl font-bold text-gray-900 dark:text-gray-100 mb-3">
              9. Account YouTube collegato
            </h2>
            <p className="mb-3">
              Se scegli di collegare il tuo account YouTube dalle Impostazioni, chiediamo a Google
              soltanto il permesso di lettura (<code>youtube.readonly</code>) e lo usiamo una volta sola
              per leggere i canali del tuo account: identificativo, nome, handle, immagine del profilo,
              numero di iscritti e numero di video.
            </p>
            <ul className="list-disc pl-6 space-y-2">
              <li>
                Questi dati servono solo a far sapere all&apos;assistente quali sono i tuoi canali
                quando ne parli in chat. Non li condividiamo con terzi e non li usiamo per pubblicità.
              </li>
              <li>
                Non conserviamo alcun token di accesso a Google: viene revocato subito dopo la lettura.
                Non possiamo quindi accedere di nuovo al tuo account né modificare nulla sul tuo canale.
              </li>
              <li>
                Puoi scollegare un canale in qualsiasi momento dalle Impostazioni: i suoi dati vengono
                cancellati. Eliminando l&apos;account vengono cancellati tutti.
              </li>
            </ul>
            <p className="mt-3">
              L&apos;uso delle informazioni ricevute dalle API di Google rispetta la{" "}
              <a
                href="https://developers.google.com/terms/api-services-user-data-policy"
                target="_blank"
                rel="noopener noreferrer"
                className="text-purple-600 font-semibold hover:underline"
              >
                Google API Services User Data Policy
              </a>
              , inclusi i requisiti di uso limitato (Limited Use). Il servizio usa i{" "}
              <a
                href="https://www.youtube.com/t/terms"
                target="_blank"
                rel="noopener noreferrer"
                className="text-purple-600 font-semibold hover:underline"
              >
                Termini di servizio di YouTube
              </a>{" "}
              e i dati sono trattati anche secondo le{" "}
              <a
                href="https://policies.google.com/privacy"
                target="_blank"
                rel="noopener noreferrer"
                className="text-purple-600 font-semibold hover:underline"
              >
                norme sulla privacy di Google
              </a>
              . Puoi revocare l&apos;accesso anche dalla pagina{" "}
              <a
                href="https://myaccount.google.com/permissions"
                target="_blank"
                rel="noopener noreferrer"
                className="text-purple-600 font-semibold hover:underline"
              >
                autorizzazioni del tuo account Google
              </a>
              .
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-gray-900 dark:text-gray-100 mb-3">
              10. Modifiche a questa Privacy Policy
            </h2>
            <p>
              Ci riserviamo il diritto di aggiornare questa Privacy Policy. Le
              modifiche verranno pubblicate su questa pagina con la data di
              aggiornamento. Ti invitiamo a consultare periodicamente questa
              pagina.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-gray-900 dark:text-gray-100 mb-3">
              11. Contatti
            </h2>
            <p>
              Per qualsiasi domanda relativa a questa Privacy Policy, contattaci
              all&apos;indirizzo:{" "}
              <a
                                href="mailto:gabriele.forestieri0912@gmail.com"
                className="text-purple-600 font-semibold hover:underline"
              >
                gabriele.forestieri0912@gmail.com
              </a>
            </p>
          </section>
        </div>
      </main>
      <Footer />
    </div>
  );
}
