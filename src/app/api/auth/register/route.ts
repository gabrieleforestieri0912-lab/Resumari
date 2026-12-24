import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { getServiceClient, TABLES } from '@/lib/supabase';
import { limitBy, getClientIp } from '@/lib/rate-limit';
import { passwordFingerprint, signSessionToken } from '@/lib/session-token';
import { toPublicUser } from '@/lib/public-user';
import { getPlanLimit } from '@/lib/credits';

const JWT_SECRET = process.env.JWT_SECRET;

export async function POST(request: Request) {
  const ip = getClientIp(request.headers);
  const { success } = await limitBy(`register:${ip}`, 20, 60 * 60 * 1000);

  if (!success) {
    return NextResponse.json(
      { message: 'Troppe richieste. Riprova più tardi.', code: 'RATE_LIMIT' },
      { status: 429 }
    );
  }

  try {
    const { email, password, name } = await request.json();

    if (!email || !password) {
      return NextResponse.json(
        { message: 'Email e password sono obbligatori', code: 'MISSING_FIELDS' },
        { status: 400 }
      );
    }

    if (password.length < 6) {
      return NextResponse.json(
        { message: 'La password deve avere almeno 6 caratteri', code: 'WEAK_PASSWORD' },
        { status: 400 }
      );
    }

    if (!JWT_SECRET) {
      return NextResponse.json(
        { message: 'Configurazione server mancante', code: 'SERVER_ERROR' },
        { status: 500 }
      );
    }

    const client = getServiceClient();
    const { data: existingUser } = await client
      .from(TABLES.USERS)
      .select('id')
      .eq('email', email.toLowerCase())
      .single();

    if (existingUser) {
      return NextResponse.json(
        { message: 'Esiste già un account con questa email. Prova a effettuare il login.', code: 'USER_EXISTS' },
        { status: 400 }
      );
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const { data: newUser, error } = await client
      .from(TABLES.USERS)
      .insert({
        // `id` esplicito: se nel database la colonna non ha un default
        // (uuid_generate_v4()/gen_random_uuid()) l'inserimento fallirebbe con
        // un not-null violation e la registrazione resterebbe impossibile.
        id: crypto.randomUUID(),
        email: email.toLowerCase(),
        password: hashedPassword,
        name: name || email.split('@')[0],
        credits: getPlanLimit('free'),
        plan: 'free',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .select()
      .single();

    if (error || !newUser) {
      // Log dettagliato: il messaggio all'utente resta generico, ma nei log
      // Vercel si vede la causa reale (RLS, colonna mancante, vincolo...).
      console.error('Registration insert failed:', { code: error?.code, message: error?.message, details: error?.details });
      return NextResponse.json(
        { message: 'Errore durante la registrazione. Riprova più tardi.', code: 'REGISTRATION_FAILED' },
        { status: 500 }
      );
    }

    const token = signSessionToken(newUser, passwordFingerprint(newUser.password));

    return NextResponse.json({
      token,
      user: toPublicUser(newUser)
    });
  } catch (error) {
    console.error('Registration error:', error);
    return NextResponse.json(
      { message: 'Errore durante la registrazione. Riprova più tardi.', code: 'REGISTRATION_FAILED' },
      { status: 500 }
    );
  }
}
