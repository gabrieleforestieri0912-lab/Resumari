import { NextResponse } from 'next/server';
import { getPlanLimit } from '@/lib/credits';
import { getServiceClient, TABLES } from '@/lib/supabase';
import { passwordFingerprint, signSessionToken } from '@/lib/session-token';
import { toPublicUser } from '@/lib/public-user';

const JWT_SECRET = process.env.JWT_SECRET;

/**
 * Endpoint di callback utilizzato per gestire l'autenticazione tramite Supabase/Google.
 * Sincronizza l'utente autenticato esternamente con il database locale di Resumari,
 * creando l'utente se non esiste o aggiornandone i dati.
 *
 * Richiede `Authorization: Bearer <access_token Supabase>`. L'identità (email,
 * nome, foto) viene letta SOLO dall'utente che Supabase restituisce per quel
 * token: il body non è mai considerato, altrimenti chiunque potrebbe ottenere
 * una sessione per qualsiasi email.
 */
export async function POST(request: Request) {
  try {
    const authHeader = request.headers.get('authorization') || '';
    const accessToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';

    if (!accessToken) {
      return NextResponse.json({ message: 'Token di accesso mancante' }, { status: 401 });
    }

    if (!JWT_SECRET) {
      return NextResponse.json({ message: 'Configurazione server mancante' }, { status: 500 });
    }

    const client = getServiceClient();

    // Verifica il token con Supabase: solo così sappiamo chi ha davvero fatto il login.
    const { data: authData, error: authError } = await client.auth.getUser(accessToken);
    const verifiedUser = authData?.user;
    if (authError || !verifiedUser?.email) {
      return NextResponse.json({ message: 'Token di accesso non valido' }, { status: 401 });
    }

    // Un'email non confermata non prova che chi fa login ne sia il proprietario.
    if (!verifiedUser.email_confirmed_at) {
      return NextResponse.json({ message: 'Email non confermata' }, { status: 403 });
    }

    const email = verifiedUser.email.toLowerCase();
    const metadata = verifiedUser.user_metadata || {};
    const name: string | null = metadata.full_name || metadata.name || null;
    const picture: string | null = metadata.avatar_url || metadata.picture || null;

    // Verifica se esiste già un utente con l'email fornita
    let { data: user } = await client
      .from(TABLES.USERS)
      .select()
      .eq('email', email)
      .single();

    // La registrazione con password non verifica l'email: collegare Google a un
    // account simile lo lascerebbe accessibile anche a chi l'ha creato. NextAuth
    // applica la stessa regola (OAuthAccountNotLinked).
    if (user?.password && user.provider !== 'google') {
      return NextResponse.json(
        { message: 'Esiste già un account con questa email. Accedi con la password o reimpostala.' },
        { status: 409 }
      );
    }

    if (user) {
      // L'utente esiste già: aggiorna le informazioni provenienti dal provider (Google)
      await client
        .from(TABLES.USERS)
        .update({
          name: name || user.name,
          picture: picture || user.picture,
          provider: 'google',
          updated_at: new Date().toISOString(),
        })
        .eq('id', user.id);
    } else {
      // L'utente non esiste: crea un nuovo profilo con i crediti e il piano di default
      const { data: newUser, error } = await client
        .from(TABLES.USERS)
        .insert({
          email,
          name: name || email.split('@')[0],
          picture,
          password: null,
          provider: 'google',
          credits: getPlanLimit('free'),
          plan: 'free',
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .select()
        .single();

      if (error || !newUser) {
        return NextResponse.json({ message: 'Errore creazione utente' }, { status: 500 });
      }
      user = newUser;
    }

    // Genera un token JWT per mantenere l'utente autenticato nell'applicazione
    const token = signSessionToken(user, passwordFingerprint(user.password));

    return NextResponse.json({
      token,
      user: toPublicUser(user),
    });
  } catch (error) {
    console.error('Supabase callback error:', error);
    return NextResponse.json({ message: 'Errore del server' }, { status: 500 });
  }
}
