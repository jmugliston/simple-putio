/**
 * @type {import('semantic-release').GlobalConfig}
 */
export default {
  branches: ['main'],
  plugins: [
    [
      '@semantic-release/commit-analyzer',
      {
        preset: 'angular',
        releaseRules: [
          {
            type: 'chore',
            release: 'patch',
          },
        ],
      },
    ],
    '@semantic-release/release-notes-generator',
    [
      '@semantic-release/npm',
      {
        npmPublish: false,
      },
    ],
    [
      // WXT reads the version from package.json, which the npm plugin has
      // just bumped, so the zip's manifest always matches the release.
      '@semantic-release/exec',
      {
        prepareCmd: 'pnpm build && pnpm check:build && pnpm zip',
        // Credentials come from the CHROME_* env vars set in the release
        // workflow.
        publishCmd:
          'pnpm wxt submit --chrome-zip .output/simple-putio-v${nextRelease.version}-chrome.zip',
      },
    ],
    [
      '@semantic-release/git',
      {
        assets: ['package.json'],
        message:
          'chore(release): ${nextRelease.version} [skip ci]\n\n${nextRelease.notes}',
      },
    ],
    [
      '@semantic-release/github',
      {
        assets: [
          {
            path: '.output/simple-putio-v*-chrome.zip',
            label: 'Chrome extension (zip)',
          },
        ],
      },
    ],
  ],
}
