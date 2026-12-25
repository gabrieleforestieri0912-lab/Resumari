import { existsSync, readFileSync } from 'node:fs'
import { describe, it, expect } from 'vitest'
import sitemap from '@/app/sitemap'
import { featureDetails } from '@/lib/features-detail'
import { guides } from '@/lib/guides'
import { SITE_URL } from '@/lib/seo'
import { toolsExtra } from '@/lib/tools-extra'

const pages = [
  ...Object.values(toolsExtra).map((t) => ({ path: `/tools/${t.slug}`, title: t.seoTitle, description: t.seoDescription })),
  ...featureDetails.map((f) => ({ path: `/features/${f.slug}`, title: f.seoTitle, description: f.seoDescription })),
  ...guides.map((g) => ({ path: `/guide/${g.slug}`, title: g.seoTitle, description: g.description })),
]

describe('SEO delle pagine pubbliche', () => {
  it('titoli e descrizioni sono unici e non vengono troncati nei risultati', () => {
    expect(new Set(pages.map((p) => p.title)).size).toBe(pages.length)
    expect(new Set(pages.map((p) => p.description)).size).toBe(pages.length)
    for (const p of pages) {
      expect(`${p.title} | Resumari`.length, p.path).toBeLessThanOrEqual(60)
      expect(p.description.length, p.path).toBeGreaterThanOrEqual(110)
      expect(p.description.length, p.path).toBeLessThanOrEqual(160)
    }
  })

  it('il layout principale non impone il suo indirizzo canonico alle altre pagine', () => {
    expect(readFileSync('src/app/layout.tsx', 'utf8')).not.toMatch(/canonical:|alternates:/)
  })

  it('ogni strumento dichiara i propri metadati', () => {
    for (const slug of Object.keys(toolsExtra)) {
      expect(readFileSync(`src/app/tools/${slug}/layout.tsx`, 'utf8')).toContain(`toolMetadata("${slug}")`)
    }
  })

  it('la sitemap elenca le pagine pubbliche e nessuna pagina privata', () => {
    const urls = sitemap().map((e) => e.url)
    expect(new Set(urls).size).toBe(urls.length)
    for (const p of pages) expect(urls).toContain(SITE_URL + p.path)
    expect(urls.join('\n')).not.toMatch(/\/(chat|dashboard|videos|settings|profile|api-keys|login|signup|auth|resetpassword|welcome)$/m)
  })

  it('i link interni di guide e strumenti portano a pagine esistenti', () => {
    const known = new Set(sitemap().map((e) => e.url.slice(SITE_URL.length)))
    for (const g of guides) for (const l of g.links) expect(known, `${g.slug} → ${l.href}`).toContain(l.href.split('#')[0])
    for (const t of Object.values(toolsExtra)) for (const r of t.related) expect(toolsExtra[r], `${t.slug} → ${r}`).toBeTruthy()
  })

  it('llms.txt elenca guide e strumenti', () => {
    const llms = readFileSync('public/llms.txt', 'utf8')
    for (const p of pages.filter((p) => !p.path.startsWith('/features'))) expect(llms).toContain(SITE_URL + p.path)
  })

  it('la sitemap statica non torna a coprire quella generata', () => {
    expect(existsSync('public/sitemap.xml')).toBe(false)
  })
})
