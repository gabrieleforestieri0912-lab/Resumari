import { describe, it, expect, vi } from 'vitest'

vi.mock('@/lib/auth', () => ({ getAuthenticatedUser: async () => ({ id: 'u1' }) }))

import { POST } from '@/app/api/document/route'
import { DOCUMENT_MAX_BYTES } from '@/lib/document-limits'

/** PDF minimo di una pagina con il contenuto indicato. */
function pdf(content: string) {
  const objects = [
    '<</Type/Catalog/Pages 2 0 R>>',
    '<</Type/Pages/Kids[3 0 R]/Count 1>>',
    '<</Type/Page/Parent 2 0 R/MediaBox[0 0 300 200]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>',
    `<</Length ${content.length}>>\nstream\n${content}\nendstream`,
    '<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>',
  ]
  let out = '%PDF-1.4\n'
  const offsets = objects.map((object, i) => {
    const offset = out.length
    out += `${i + 1} 0 obj\n${object}\nendobj\n`
    return offset
  })
  const xref = out.length
  out += `xref\n0 6\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}`
  return `${out}trailer<</Size 6/Root 1 0 R>>\nstartxref\n${xref}\n%%EOF`
}

function upload(content: BlobPart, type: string) {
  const form = new FormData()
  form.append('file', new File([content], 'documento', { type }))
  return POST(new Request('http://localhost/api/document', { method: 'POST', body: form }))
}

describe('POST /api/document', () => {
  it('estrae il testo da un PDF', async () => {
    const res = await upload(pdf('BT /F1 18 Tf 20 100 Td (Ciao dal PDF) Tj ET'), 'application/pdf')
    expect(res.status).toBe(200)
    expect(await res.json()).toMatchObject({ text: 'Ciao dal PDF', wordCount: 3 })
    // Il primo avvio di pdfjs è lento quando la suite gira tutta in parallelo.
  }, 20_000)

  it('spiega quando il PDF non contiene testo', async () => {
    expect((await upload(pdf(' '), 'application/pdf')).status).toBe(422)
  })

  it('rifiuta i file troppo grandi', async () => {
    expect((await upload(new Uint8Array(DOCUMENT_MAX_BYTES + 1), 'text/plain')).status).toBe(413)
  })
})
