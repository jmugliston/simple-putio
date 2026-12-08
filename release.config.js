/**
 * @type {import('semantic-release').GlobalConfig}
 */
export default {
  branches: ['main', { name: 'next', prerelease: true }],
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
        // Only stable releases go to the Chrome Web Store: every prerelease
        // on `next` has the same numeric manifest version (e.g. 3.0.0), which
        // the store rejects after the first upload. Credentials come from the
        // CHROME_* env vars set in the release workflow.
        publishCmd:
          'if [ "${branch.name}" = "main" ]; then pnpm wxt submit --chrome-zip .output/simple-putio-v${nextRelease.version}-chrome.zip; else echo "Skipping Chrome Web Store publish for prerelease branch ${branch.name}"; fi',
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
