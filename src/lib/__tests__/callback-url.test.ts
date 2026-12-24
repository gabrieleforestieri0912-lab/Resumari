import { describe, it, expect } from 'vitest'
import { safeCallbackUrl } from '@/lib/callback-url'

describe('safeCallbackUrl', () => {
  it('accetta i percorsi interni con i loro parametri', () => {
    expect(safeCallbackUrl('/api/mcp/oauth/authorize?state=x')).toBe('/api/mcp/oauth/authorize?state=x')
  })

  it('rifiuta tutto ciò che porta fuori dal sito', () => {
    for (const raw of [null, '', 'https://evil.example', '//evil.example', '/\\evil.example', '/\t/evil.example', 'javascript:alert(1)']) {
      expect(safeCallbackUrl(raw)).toBeUndefined()
    }
  })
})
