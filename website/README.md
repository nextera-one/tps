# TPS static project website

Canonical host: `https://tps.openat.nextera.one/`.

The site is built from repository-owned source. Core content, navigation, and
OPP metadata are readable without JavaScript. The optional playground loads the
repository’s checked-in browser bundle locally; it does not send input over the network. CSS and documents are served from
the same host; there are no analytics or third-party browser requests.

```sh
npm run site:test
npm run site:build
python3 -m http.server 8080 --directory build/website
```

No dependency installation is needed for these website commands (Node 22+).
The existing SDK build and package exports are unchanged. The Marked renderer is
vendored from OPP's upstream copy; its MIT notice is included in the build.

| Route | Source |
| --- | --- |
| `/` | Project facts and SDK introduction |
| `/spec/` | Current `README.md` implementation reference |
| `/history/` | Current `CHANGELOG.md` |
| `/license/` | Current `LICENSE`, with renderer notice |
| `/tps-uid/` | TPSUID7RB usage and scope |
| `/standard/` | Legacy route with the current README reference |
| `/examples/` | Written SDK examples |
| `/comparison/` | Comparison of coordinate representations within this SDK |
| `/playground/` | Local parser and reversible-identifier demonstration |
| `/opp.json` | OPP 0.3 project record |

Serve `build/website` as a static root. The server must resolve directory
indexes and redirect `/tps-uid` to `/tps-uid/` (as a normal static directory)
while retaining query parameters. Apply that rule to the other directory pages.
Configure HTTPS separately. The website build does not change DNS or hosting.

Include `website/nginx-cache.conf` in this host's Nginx server configuration.
Pages and assets use stable URLs, so cached copies must be revalidated before
reuse. ETag and Last-Modified validation can still return 304 without downloading
unchanged files. An already-cached page may need one hard reload to receive the
new policy. This setting applies only to the TPS host.

The project record retains a stable URN and records package version 0.8.0 with
the 4 April 2026 date from `CHANGELOG.md`. It does not infer a maturity label.
Apache-2.0 is declared with software scope, based on package metadata and the
repository license. The destination was verified on 5 December 2026; its
`deployment_status` is `published`.
Validate it using the current OPP validator in a sibling checkout:

```sh
node ../opp/scripts/validate-project.mjs --require-version 0.3 website/opp.json
```

No content from previous external websites is overwritten by this build.
Retain the old domain and any required redirects until consumers and old paths
have been checked. Package publication is separate from website deployment.
