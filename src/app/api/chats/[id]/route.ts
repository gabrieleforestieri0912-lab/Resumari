import { NextResponse } from 'next/server';
import { getServiceClient, TABLES } from '@/lib/supabase';
import { getAuthenticatedUser } from '@/lib/auth';

/**
 * Endpoint API per l'eliminazione di una specifica chat.
 * Verifica che l'utente richiedente sia il proprietario della chat prima di procedere.
 *
 * Parametro URL: id (il chat_id della conversazione da eliminare).
 */
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  // Autenticazione tramite token
  const user = await getAuthenticatedUser(request);
  if (!user) {
    return NextResponse.json({ message: 'Non autorizzato' }, { status: 401 });
  }

  try {
    const { id } = await params;

    const client = getServiceClient();

    // Elimina la chat solo se appartiene all'utente autenticato (sicurezza)
    await client
      .from(TABLES.CHATS)
      .delete()
      .eq('user_id', user.id)
      .eq('chat_id', id);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Delete chat error:', error);
    return NextResponse.json({ message: 'Errore nell\'eliminazione chat' }, { status: 500 });
  }
}
