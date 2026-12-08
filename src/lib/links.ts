export const MAX_LINKS_PER_SELECTION = 20

const MAGNET_RE = /magnet:\?xt=[^\s"'<>]+/gi
const URL_RE = /https?:\/\/[^\s"'<>]+/gi
const TRAILING_PUNCTUATION = /[).,;:!?\]}]+$/

/**
 * Find magnet links and http(s) URLs in a piece of selected text, in the order
 * they appear, without duplicates.
 */
export function extractLinks(
  text: string,
  limit = MAX_LINKS_PER_SELECTION
): string[] {
  const found: { index: number; link: string }[] = []

  for (const re of [MAGNET_RE, URL_RE]) {
    for (const match of text.matchAll(re)) {
      const link = match[0].replace(TRAILING_PUNCTUATION, '')
      // A URL inside a magnet's parameters (e.g. a tracker) is not a link
      const insideMagnet = found.some(
        (f) =>
          f.link.startsWith('magnet:') &&
          match.index! > f.index &&
          match.index! < f.index + f.link.length
      )
      if (!insideMagnet) found.push({ index: match.index!, link })
    }
  }

  return [
    ...new Set(found.sort((a, b) => a.index - b.index).map((f) => f.link)),
  ].slice(0, limit)
}
