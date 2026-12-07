import { extractLinks } from './links'

const MAGNET_A = 'magnet:?xt=urn:btih:aaaa&dn=First'
const MAGNET_B =
  'magnet:?xt=urn:btih:bbbb&dn=Second&tr=http://tracker.example/announce'

describe('extractLinks', () => {
  it('finds magnets and URLs in order', () => {
    const text = `Grab ${MAGNET_A} or https://example.com/file.torrent, then ${MAGNET_B}.`
    expect(extractLinks(text)).toEqual([
      MAGNET_A,
      'https://example.com/file.torrent',
      MAGNET_B,
    ])
  })

  it('ignores URLs inside magnet parameters', () => {
    expect(extractLinks(MAGNET_B)).toEqual([MAGNET_B])
  })

  it('removes duplicates and trailing punctuation', () => {
    expect(
      extractLinks('(see https://a.example/x). Again: https://a.example/x!')
    ).toEqual(['https://a.example/x'])
  })

  it('returns nothing for plain text', () => {
    expect(extractLinks('no links here, just www.example.com')).toEqual([])
  })

  it('caps the number of links', () => {
    const text = Array.from(
      { length: 30 },
      (_, i) => `https://x.example/${i}`
    ).join(' ')
    expect(extractLinks(text)).toHaveLength(20)
    expect(extractLinks(text, 3)).toHaveLength(3)
  })
})
