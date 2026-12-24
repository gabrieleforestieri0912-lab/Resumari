import { describe, it, expect } from 'vitest'
import { renderDemoHtml } from '@/lib/demo-html'

const VID = 'dQw4w9WgXcQ'

describe('renderDemoHtml', () => {
  it('neutralizza l\'HTML scritto dal modello in ogni blocco', () => {
    const evil = '<img src=x onerror=alert(1)>'
    const html = renderDemoHtml(`# ${evil}\n\n${evil}\n\n- ${evil}\n\n**${evil}** [01:23 ${evil}]`, VID)
    expect(html).not.toMatch(/<img/i)
    expect(html).toContain('&lt;img src=x onerror=alert(1)&gt;')
  })

  it('non lascia uscire l\'ID video dall\'attributo', () => {
    expect(renderDemoHtml('[01:23 Intro]', '"><script>alert(1)</script>')).not.toContain('<script')
  })

  it('crea un solo bottone per timestamp e lascia nel testo gli orari nudi', () => {
    const html = renderDemoHtml('[01:23 Intro] e poi [2:05], alle 9:00', VID)
    expect(html.match(/<button/g)).toHaveLength(2)
    expect(html).toContain('data-seconds="125"')
    expect(html).toContain('alle 9:00')
  })

  it('mantiene titoli, grassetto, timestamp e link YouTube', () => {
    const html = renderDemoHtml(`## Titolo\n\n**forte** [01:23 Intro] https://youtu.be/${VID}`, VID)
    expect(html).toContain('<h3')
    expect(html).toContain('<strong>forte</strong>')
    expect(html).toContain(`data-seconds="83" data-videoid="${VID}"`)
    expect(html).toContain('Guarda il video')
  })
})
