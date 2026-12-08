#!/usr/bin/env node
// Fails if the production build could leak credentials:
//  - any reference to `oauth_token` (tokens must only travel in headers)
//  - the development token from .env / VITE_ACCESS_TOKEN
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'

const OUTPUT_DIR = '.output/chrome-mv3'

if (!existsSync(OUTPUT_DIR)) {
  console.error(`${OUTPUT_DIR} not found: run \`pnpm build\` first`)
  process.exit(1)
}

const readDevToken = () => {
  if (process.env.VITE_ACCESS_TOKEN) return process.env.VITE_ACCESS_TOKEN
  if (!existsSync('.env')) return null
  const line = readFileSync('.env', 'utf8')
    .split('\n')
    .find((l) => l.startsWith('VITE_ACCESS_TOKEN='))
  return line?.slice('VITE_ACCESS_TOKEN='.length).trim() || null
}

const forbidden = [
  { label: 'oauth_token query parameter', value: 'oauth_token' },
]
const devToken = readDevToken()
if (devToken)
  forbidden.push({ label: 'development access token', value: devToken })

const walk = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    return statSync(path).isDirectory() ? walk(path) : [path]
  })

const problems = []
for (const file of walk(OUTPUT_DIR)) {
  if (!/\.(js|html|json|css)$/.test(file)) continue
  const content = readFileSync(file, 'utf8')
  for (const { label, value } of forbidden) {
    if (content.includes(value)) problems.push(`${file}: contains ${label}`)
  }
}

if (problems.length > 0) {
  console.error(problems.join('\n'))
  process.exit(1)
}
console.log(`Build check passed (${forbidden.length} patterns)`)
