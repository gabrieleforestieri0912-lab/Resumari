/**
 * Trasforma la risposta dell'AI in HTML per la demo della landing.
 *
 * Il testo del modello non è affidabile: può ripetere HTML presente nel titolo
 * o nella trascrizione di un video. Viene quindi neutralizzato PRIMA di
 * aggiungere i nostri tag, gli unici che arrivano a `dangerouslySetInnerHTML`.
 */

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function parseTimeToSeconds(timeStr: string): number {
  const parts = timeStr.split(":").map(Number);
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return parts[0] || 0;
}

// Icona videocamera vera (stile lucide "video"): il link timestamp mostra
// la camera + il solo secondaggio, in rosso come prima.
const CAMERA_ICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="text-red-600 shrink-0"><path d="m16 10 6-3v10l-6-3"/><rect x="2" y="6" width="14" height="12" rx="2"/></svg>`;

function formatTimestampLinks(text: string, videoId?: string | null): string {
  if (!videoId || !text) return text;
  // `[MM:SS Titolo]` oppure MM:SS nudo: il bottone mostra solo il secondaggio.
  // Una sola passata, altrimenti il tempo dentro un bottone già creato
  // verrebbe trasformato di nuovo.
  const regex = /\[(\d{1,2}:\d{2}(?::\d{2})?)[^\]]*?\]|(\d{1,2}:\d{2}(?::\d{2})?)(?![^<]*>)/g;
  return text.replace(regex, (_, bracketed, plain) => {
    const time = bracketed || plain;
    const seconds = parseTimeToSeconds(time);
    return `<button type="button" class="timestamp-link inline-flex items-center gap-1.5 px-2 py-1 my-0.5 rounded-lg bg-red-50 border border-red-200 font-bold text-xs hover:bg-red-100 transition-colors cursor-pointer align-middle" data-seconds="${seconds}" data-videoid="${videoId}" title="Vai a ${time}">${CAMERA_ICON_SVG}<span class="font-mono text-red-700">${time}</span></button>`;
  });
}

function formatYouTubeLinks(text: string): string {
  if (!text) return text;
  const urlRegex = /(https?:\/\/(?:www\.)?(?:youtube\.com\/watch\?v=|youtu\.be\/)([a-zA-Z0-9_-]{11}))/g;
  return text.replace(urlRegex, (match, url, videoId) => {
    return `<button type="button" class="video-link inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-purple-50 border border-purple-200 text-purple-700 font-bold text-xs hover:bg-purple-100 transition-colors cursor-pointer" data-videoid="${videoId}"><svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="currentColor" class="shrink-0"><path d="M23.5 6.19a3.02 3.02 0 0 0-2.12-2.14C19.5 3.5 12 3.5 12 3.5s-7.5 0-9.38.55A3.02 3.02 0 0 0 .5 6.19 31.6 31.6 0 0 0 0 12a31.6 31.6 0 0 0 .5 5.81 3.02 3.02 0 0 0 2.12 2.14c1.88.55 9.38.55 9.38.55s7.5 0 9.38-.55a3.02 3.02 0 0 0 2.12-2.14A31.6 31.6 0 0 0 24 12a31.6 31.6 0 0 0-.5-5.81zM9.55 15.57V8.43L15.82 12l-6.27 3.57z"/></svg>Guarda il video</button>`;
  });
}

function inlineFormatting(text: string): string {
  return text
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/\*([^*]+)\*/g, "<em>$1</em>");
}

const HEADING_TAGS: Record<number, string> = { 1: "h2", 2: "h3", 3: "h4" };
const HEADING_CLASSES: Record<number, string> = {
  1: "text-xl md:text-2xl font-black text-gray-900 dark:text-gray-100 mt-4 mb-2.5 leading-tight",
  2: "text-lg md:text-xl font-black text-gray-900 dark:text-gray-100 mt-4 mb-2 leading-snug",
  3: "text-base md:text-lg font-bold text-gray-900 dark:text-gray-100 mt-3 mb-1.5 leading-snug",
};

/**
 * Converte il markdown semplice dell'AI in HTML strutturato: titoli di varie
 * grandezze (#, ##, ###), paragrafi separati, elenchi puntati/numerati,
 * grassetto e italic. I bottoni timestamp/YouTube iniettati prima passano
 * invariati (nessun asterisco nei loro attributi).
 */
function cleanResponse(text: string): string {
  const html: string[] = [];

  const flushParagraph = (lines: string[]) => {
    if (lines.length === 0) return;
    html.push(
      `<p class='mb-3 leading-relaxed text-gray-800 dark:text-gray-200'>${inlineFormatting(lines.join("<br/>"))}</p>`,
    );
  };

  for (const rawBlock of text.split(/\n{2,}/)) {
    const lines = rawBlock.split("\n");
    let para: string[] = [];
    let i = 0;
    while (i < lines.length) {
      const line = lines[i].trim();
      if (!line) {
        i++;
        continue;
      }
      // Titoli markdown: # / ## / ###
      const hMatch = line.match(/^(#{1,3})\s+(.+)$/);
      if (hMatch) {
        flushParagraph(para);
        para = [];
        const level = hMatch[1].length;
        html.push(
          `<${HEADING_TAGS[level]} class='${HEADING_CLASSES[level]}'>${inlineFormatting(hMatch[2].trim())}</${HEADING_TAGS[level]}>`,
        );
        i++;
        continue;
      }
      // Elenchi: raggruppa le righe consecutive dello stesso tipo
      const ordered = /^\s*\d+\.\s+/.test(line);
      const unordered = /^\s*[-*]\s+/.test(line);
      if (ordered || unordered) {
        flushParagraph(para);
        para = [];
        const items: string[] = [];
        while (i < lines.length) {
          const li = lines[i].trim();
          const liOrdered = /^\s*\d+\.\s+/.test(li);
          const liUnordered = /^\s*[-*]\s+/.test(li);
          if ((ordered && !liOrdered) || (!ordered && !liUnordered)) break;
          items.push(
            `<li class='ml-3 ${ordered ? "list-decimal" : "list-disc"} text-gray-800 dark:text-gray-200 leading-relaxed'>${inlineFormatting(li.replace(/^\s*(?:[-*]|\d+\.)\s+/, ""))}</li>`,
          );
          i++;
        }
        html.push(
          `<${ordered ? "ol" : "ul"} class='my-2 space-y-1'>${items.join("")}</${ordered ? "ol" : "ul"}>`,
        );
        continue;
      }
      para.push(line);
      i++;
    }
    flushParagraph(para);
    para = [];
  }

  return html.join("");
}

export function renderDemoHtml(text: string, videoId?: string | null): string {
  // L'ID finisce in un attributo HTML: passa solo il formato di YouTube.
  const safeVideoId = videoId && /^[\w-]{11}$/.test(videoId) ? videoId : null;
  return cleanResponse(formatTimestampLinks(formatYouTubeLinks(escapeHtml(text)), safeVideoId));
}
