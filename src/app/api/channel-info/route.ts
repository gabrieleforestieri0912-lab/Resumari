import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { limitBy } from "@/lib/rate-limit";

const YOUTUBE_API_KEY = process.env.YOUTUBE_API_KEY || "";

/**
 * Endpoint API per recuperare informazioni su un canale YouTube.
 * Restituisce i dettagli del canale (titolo, descrizione, thumbnail)
 * e un elenco dei video più recenti caricati.
 *
 * Richiede il parametro query 'channelId'.
 */
export async function GET(request: Request) {
  // La quota YouTube è unica per tutto il sito: serve il login e un limite per utente.
  const user = await getAuthenticatedUser(request);
  if (!user) {
    return NextResponse.json({ message: "Non autorizzato" }, { status: 401 });
  }
  const { success } = await limitBy(`youtube:${user.id}`, 60, 60 * 60 * 1000);
  if (!success) {
    return NextResponse.json({ message: "Troppe richieste. Riprova più tardi." }, { status: 429 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const channelId = searchParams.get("channelId");

    // Validazione parametri di input
    if (!channelId) {
      return NextResponse.json({ message: "channelId obbligatorio" }, { status: 400 });
    }

    if (!YOUTUBE_API_KEY) {
      return NextResponse.json({ message: "YouTube API non configurata" }, { status: 500 });
    }

    // 1. Recupero informazioni generali del canale tramite API di YouTube
    const channelUrl = `https://www.googleapis.com/youtube/v3/channels?part=snippet,contentDetails&id=${encodeURIComponent(channelId)}&key=${YOUTUBE_API_KEY}`;
    const channelRes = await fetch(channelUrl);
    const channelData = await channelRes.json();

    if (!channelData.items || channelData.items.length === 0) {
      return NextResponse.json({ message: "Canale non trovato" }, { status: 404 });
    }

    const snippet = channelData.items[0].snippet;
    // L'ID della playlist "uploads" contiene tutti i video caricati dal canale
    const uploadsPlaylistId = channelData.items[0].contentDetails.relatedPlaylists.uploads;

    // 2. Recupero dell'elenco dei video più recenti dalla playlist di upload
    const videos: Array<{ videoId: string; title: string; publishedAt: string; thumbnails: any }> = [];
    const playlistUrl = `https://www.googleapis.com/youtube/v3/playlistItems?part=snippet&playlistId=${uploadsPlaylistId}&maxResults=12&key=${YOUTUBE_API_KEY}`;
    const playlistRes = await fetch(playlistUrl);
    const playlistData = await playlistRes.json();

    if (playlistData.items) {
      for (const item of playlistData.items) {
        if (item.snippet?.resourceId?.videoId) {
          videos.push({
            videoId: item.snippet.resourceId.videoId,
            title: item.snippet.title,
            publishedAt: item.snippet.publishedAt,
            thumbnails: item.snippet.thumbnails,
          });
        }
      }
    }

    // Risposta finale con i dati aggregati del canale e i video
    return NextResponse.json({
      channelId,
      channelTitle: snippet.title,
      channelThumbnail: snippet.thumbnails?.high?.url || snippet.thumbnails?.default?.url || null,
      channelDescription: snippet.description || "",
      videos,
    });
  } catch (error) {
    console.error("Error fetching channel info:", error);
    return NextResponse.json({ message: "Errore nel recupero info canale" }, { status: 500 });
  }
}
