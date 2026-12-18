# Publishing `kana-map` to npm

The package isn't on npm yet. Apps use it through `link:../kana-map-ui-lib` (crypt-transport-web, crypt-transport-rider-app) or a vendored tarball (crypt-transport: `vendor/kana-map-<version>.tgz`).

## Before a release

```sh
pnpm install
pnpm typecheck && pnpm test && pnpm build
npm pack --dry-run        # lists exactly what will be published
```

The package should contain only `dist/` (ESM, CJS, `.d.ts`, `.d.cts`, source maps, `style.css`), `docs/`, `README.md`, `CHANGELOG.md`, `LICENSE` and `package.json`. Check that there are no `.env` files, no `example/` and no `node_modules`.

## Versioning

kana-map follows [semver](https://semver.org):

- **patch** (0.1.1): fixes that don't change the API
- **minor** (0.2.0): new components, props, client methods or options. Before 1.0, a minor release may also include a breaking change, and the CHANGELOG must say so.
- **major** (1.0.0 and later): breaking changes

1. Move the `## Unreleased` notes in `CHANGELOG.md` under the new version, with the date.
2. `npm version patch|minor|major` bumps `package.json` and creates the commit and the tag `vX.Y.Z`.
3. `git push && git push --tags`

## Option A: publish from your machine

```sh
npm login                 # once: your npm account (the package name kana-map must be free or yours)
npm whoami
npm publish --access public
```

`prepublishOnly` runs `pnpm typecheck && pnpm test && pnpm build` first, so a failing build never gets published.

## Option B: publish from GitHub Actions (`NPM_TOKEN`)

`.github/workflows/publish.yml` publishes when you push a tag `v*`:

1. Create the GitHub repository and push `main` and the tags.
2. On npmjs.com, go to Access Tokens → Generate New Token → **Granular** (or Automation), with publish rights to `kana-map`.
3. In the GitHub repository, go to Settings → Secrets and variables → Actions → New repository secret. Name it `NPM_TOKEN` and paste the token.
4. Push a tag: `npm version minor && git push --follow-tags`.

The workflow runs the typecheck, the tests and the build, then `npm publish --access public`. It doesn't add `--provenance`: npm only signs provenance for **public** source repositories, and this one is private (publishing with it fails). If the repository becomes public, add `--provenance` and `permissions: id-token: write` back.

`.github/workflows/ci.yml` runs the same checks, plus `npm pack --dry-run` and the example's build, on every push and pull request.

## After publishing: switch the apps from the local link

```sh
# crypt-transport-web, crypt-transport-rider-app
pnpm add kana-map@^0.1.0      # replaces "link:../kana-map-ui-lib"
# then remove server.fs.allow's ../kana-map-ui-lib entry in vite.config.ts (dedupe can stay)

# crypt-transport (backend)
pnpm add kana-map@^0.1.0      # replaces "file:vendor/kana-map-0.1.0.tgz"
git rm -r vendor && remove "COPY vendor ./vendor" from the Dockerfile
```

Until then, after changing the package, refresh the backend's tarball with `pnpm vendor:kana-map` in crypt-transport. The linked web apps pick up a rebuilt `dist` by themselves.
