import NextAuth from 'next-auth';
import GoogleProvider from 'next-auth/providers/google';
import CredentialsProvider from 'next-auth/providers/credentials';
import { SupabaseAdapter } from '@/lib/nextauth-adapter';
import bcrypt from 'bcryptjs';
import { getServiceClient, TABLES } from '@/lib/supabase';
import { getPlanLimit } from '@/lib/credits';
import { passwordFingerprint, signSessionToken } from '@/lib/session-token';
import { getClientIp, loginAllowed } from '@/lib/rate-limit';

/**
 * Configurazione di NextAuth per la gestione dell'autenticazione.
 * Supporta l'accesso tramite Google OAuth e credenziali classiche (Email/Password).
 * Utilizza un adapter personalizzato per persistere i dati su Supabase.
 */
export const authOptions = {
  adapter: SupabaseAdapter(),
  providers: [
    // Provider per l'autenticazione tramite account Google
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
    }),
    // Provider per l'autenticazione tramite email e password
    CredentialsProvider({
      name: 'Credentials',
      credentials: {
        email: { label: 'Email', type: 'text' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials, req) {
        if (!credentials?.email || !credentials?.password) return null;

        // Il messaggio arriva così com'è alla pagina di login.
        const ip = getClientIp(new Headers(req?.headers as Record<string, string> | undefined));
        if (!(await loginAllowed(credentials.email, ip))) {
          throw new Error('Troppi tentativi di accesso. Riprova tra 15 minuti.');
        }

        const client = getServiceClient();
        const { data: user } = await client
          .from(TABLES.USERS)
          .select()
          .eq('email', credentials.email.toLowerCase())
          .single();

        if (!user || !user.password) return null;

        // Verifica la validità della password tramite bcrypt
        const isValid = await bcrypt.compare(credentials.password, user.password);
        if (!isValid) return null;

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          credits: user.credits ?? getPlanLimit('free'),
          plan: user.plan || 'free',
          pv: passwordFingerprint(user.password),
        };
      },
    }),
  ],
  callbacks: {
    /**
     * Callback eseguita quando la sessione viene creata o aggiornata.
     * Permette di aggiungere dati personalizzati (come crediti e piano) all'oggetto sessione.
     */
    async session({ session, token }: any) {
      if (token) {
        session.user.id = token.id;
        session.user.credits = token.credits;
        session.user.plan = token.plan;
        session.customToken = token.customToken;
        session.pv = token.pv;
      }

      // NOTA: qui NON si interroga il database (es. per l'avatar aggiornato).
      // Questo callback gira a ogni /api/auth/session — anche durante il login
      // Google — e una query lenta appendeva tutto il flusso fino al timeout,
      // ributtando l'utente al login senza sessione. L'avatar si sincronizza
      // al login OAuth tramite adapter.updateUser: basta e avanza.
      return session;
    },
    /**
     * Callback eseguita durante la creazione o l'aggiornamento del token JWT.
     * Utilizzata per includere informazioni dell'utente nel token e generare un token personalizzato.
     */
    async jwt({ token, user, trigger, session }: any) {
      if (user && process.env.JWT_SECRET) {
        token.id = user.id;
        token.credits = user.credits;
        token.plan = user.plan;
        token.pv = user.pv;

        // Genera un token JWT separato per l'uso in API esterne
        token.customToken = signSessionToken(user, user.pv);
      }

      // Permette l'aggiornamento dei crediti/piano nella sessione senza richiedere il login
      if (trigger === "update" && session?.credits !== undefined) {
        token.credits = session.credits;
        token.plan = session.plan;
      }

      return token;
    },
  },
  pages: {
    signIn: '/login',
    error: '/auth/error',
  },
  session: {
    strategy: 'jwt' as const,
    maxAge: 30 * 24 * 60 * 60, // Sessione valida per 30 giorni
  },
  secret: process.env.NEXTAUTH_SECRET,
};

const handler = NextAuth(authOptions);

/**
 * Wrapper per l'handler di NextAuth che cattura gli errori a livello globale
 * per evitare crash del server durante l'autenticazione.
 */
async function safeHandler(req: Request, ...args: any[]) {
  try {
    return await handler(req, ...args);
  } catch (e) {
    console.error('NextAuth handler error:', e);
    return Response.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export { safeHandler as GET, safeHandler as POST };
