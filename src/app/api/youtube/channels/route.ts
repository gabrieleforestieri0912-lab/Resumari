import { NextResponse } from 'next/server'
import { getAuthenticatedUser } from '@/lib/auth'
import { deleteUserChannels, getUserChannels, isYouTubeConnectConfigured } from '@/lib/youtube-account'

/** Canali YouTube collegati dall'utente. */
export async function GET(request: Request) {
  const user = await getAuthenticatedUser(request)
  if (!user) return NextResponse.json({ message: 'Non autorizzato' }, { status: 401 })
  return NextResponse.json({
    channels: await getUserChannels(user.id),
    available: isYouTubeConnectConfigured(),
  })
}

/** Scollega un canale (`?channelId=UC…`) o tutti. */
export async function DELETE(request: Request) {
  const user = await getAuthenticatedUser(request)
  if (!user) return NextResponse.json({ message: 'Non autorizzato' }, { status: 401 })
  const channelId = new URL(request.url).searchParams.get('channelId')
  const ok = await deleteUserChannels(user.id, channelId)
  if (!ok) return NextResponse.json({ message: 'Impossibile scollegare il canale' }, { status: 500 })
  return NextResponse.json({ channels: await getUserChannels(user.id) })
}
