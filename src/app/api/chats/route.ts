import { NextResponse } from 'next/server';
import { getServiceClient, TABLES } from '@/lib/supabase';
import { getAuthenticatedUser } from '@/lib/auth';

export async function GET(request: Request) {
  const user = await getAuthenticatedUser(request);
  if (!user) {
    return NextResponse.json({ message: 'Non autorizzato' }, { status: 401 });
  }

  try {
    const client = getServiceClient();
    const { data: chats } = await client
      .from(TABLES.CHATS)
      .select()
      .eq('user_id', user.id)
      .order('updated_at', { ascending: false });

    // Clients consume a camelCase shape (chat page, dashboard); keep the raw
    // snake_case columns too so existing consumers/tests stay compatible.
    const normalized = (chats || []).map((c: any) => ({
      ...c,
      chatId: c.chat_id,
      createdAt: c.created_at,
      updatedAt: c.updated_at,
      videoId: c.video_id ?? null,
    }));

    return NextResponse.json(normalized);
  } catch (error) {
    console.error('Get chats error:', error);
    return NextResponse.json({ message: 'Errore nel recupero chat' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const user = await getAuthenticatedUser(request);
  if (!user) {
    return NextResponse.json({ message: 'Non autorizzato' }, { status: 401 });
  }

  try {
    const { chatId, title, messages } = await request.json();

    if (!chatId) {
      return NextResponse.json({ message: 'Chat ID obbligatorio' }, { status: 400 });
    }

    const chatData = {
      user_id: user.id,
      chat_id: chatId,
      title: title || 'Nuova Conversazione',
      messages: messages || [],
      updated_at: new Date().toISOString(),
    };

    const client = getServiceClient();

    // Check if chat exists
    const { data: existingChat } = await client
      .from(TABLES.CHATS)
      .select('id')
      .eq('user_id', user.id)
      .eq('chat_id', chatId)
      .single();

    if (existingChat) {
      await client
        .from(TABLES.CHATS)
        .update(chatData)
        .eq('id', existingChat.id);
    } else {
      await client
        .from(TABLES.CHATS)
        .insert({ ...chatData, created_at: new Date().toISOString() });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Save chat error:', error);
    return NextResponse.json({ message: 'Errore nel salvataggio chat' }, { status: 500 });
  }
}
