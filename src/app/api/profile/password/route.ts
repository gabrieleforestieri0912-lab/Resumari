import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { getServiceClient, TABLES } from '@/lib/supabase';
import { getAuthenticatedUser } from '@/lib/auth';

/**
 * Endpoint API per l'aggiornamento della password dell'utente dal proprio profilo.
 * Verifica la password attuale prima di permettere il cambio.
 *
 * Aspetta un JSON con i campi 'currentPassword' e 'newPassword'.
 */
export async function PUT(request: Request) {
  // Autenticazione tramite token
  const user = await getAuthenticatedUser(request);
  if (!user) {
    return NextResponse.json({ message: 'Non autorizzato' }, { status: 401 });
  }

  try {
    const { currentPassword, newPassword } = await request.json();

    if (!currentPassword || !newPassword) {
      return NextResponse.json(
        { message: 'Password attuale e nuova password sono obbligatorie' },
        { status: 400 }
      );
    }

    if (newPassword.length < 6) {
      return NextResponse.json(
        { message: 'La nuova password deve avere almeno 6 caratteri' },
        { status: 400 }
      );
    }

    const client = getServiceClient();

    // Confronta la password fornita con l'hash salvato nel DB
    const isPasswordValid = await bcrypt.compare(currentPassword, user.password || '');
    if (!isPasswordValid) {
      return NextResponse.json(
        { message: 'Password attuale non corretta' },
        { status: 400 }
      );
    }

    // Cripta la nuova password e aggiorna il profilo utente
    const hashedPassword = await bcrypt.hash(newPassword, 10);
    await client
      .from(TABLES.USERS)
      .update({ password: hashedPassword, updated_at: new Date().toISOString() })
      .eq('id', user.id);

    return NextResponse.json({ message: 'Password aggiornata con successo' });
  } catch (error) {
    console.error('Change password error:', error);
    return NextResponse.json({ message: 'Errore nel cambio password' }, { status: 500 });
  }
}
