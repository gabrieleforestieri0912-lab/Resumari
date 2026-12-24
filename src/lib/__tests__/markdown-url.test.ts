import { describe, it, expect } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import ReactMarkdown from 'react-markdown'
import { chatUrlTransform } from '@/lib/markdown-url'

const render = (md: string) =>
  renderToStaticMarkup(createElement(ReactMarkdown, { urlTransform: chatUrlTransform }, md))

describe('link della chat', () => {
  it('conserva i link timestamp', () => {
    expect(render('[1:23](timestamp:83)')).toContain('href="timestamp:83"')
  })

  it('continua a bloccare gli schemi pericolosi', () => {
    expect(render('[x](javascript:alert(1))')).not.toContain('javascript')
  })
})
