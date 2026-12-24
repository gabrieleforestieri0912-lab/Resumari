import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { getServiceClient, TABLES } from '@/lib/supabase';
import { getClientIp, loginAllowed } from '@/lib/rate-limit';
import { passwordFingerprint, signSessionToken } from '@/lib/session-token';
import { toPublicUser } from '@/lib/public-user';

const JWT_SECRET = process.env.JWT_SECRET;

/**
 * Endpoint API per l'autenticazione dell'utente (Login).
 * Verifica le credenziali fornite e genera un token JWT per l'accesso.
 *
 * Aspetta un JSON con i campi 'email' e 'password'.
 */
export async function POST(request: Request) {
  try {
    const { email, password } = await request.json();

    if (!email || !password) {
      return NextResponse.json(
        { message: 'Email e password sono obbligatori' },
        { status: 400 }
      );
    }

    // Limite sui tentativi per prevenire attacchi brute-force
    if (!(await loginAllowed(email, getClientIp(request.headers)))) {
      return NextResponse.json(
        { message: 'Troppi tentativi di accesso. Riprova tra 15 minuti.' },
        { status: 429 }
      );
    }

    if (!JWT_SECRET) {
      return NextResponse.json(
        { message: 'Configurazione server mancante' },
        { status: 500 }
      );
    }

    const client = getServiceClient();

    // Recupero dell'utente tramite email (normalizzata in minuscolo)
    const { data: user } = await client
      .from(TABLES.USERS)
      .select()
      .eq('email', email.toLowerCase())
      .single();

    if (!user || !user.password) {
      return NextResponse.json(
        { message: 'Credenziali non valide' },
        { status: 401 }
      );
    }

    // Verifica della password utilizzando bcrypt per confrontare l'hash salvato
    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      return NextResponse.json(
        { message: 'Credenziali non valide' },
        { status: 401 }
      );
    }

    // Generazione del token JWT con validità di 7 giorni
    const token = signSessionToken(user, passwordFingerprint(user.password));

    return NextResponse.json({
      token,
      user: toPublicUser(user)
    });
  } catch (error) {
    console.error('Login error:', error);
    return NextResponse.json(
      { message: 'Errore durante il login' },
      { status: 500 }
    );
  }
}
