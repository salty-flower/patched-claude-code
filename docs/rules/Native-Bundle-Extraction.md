# Native Bundle Extraction

Claude Code target staging is a support contract, not a best-effort
decompiler promise. Every staged target must record which package shape and
extraction layout produced `staging/<version>/cli.js`.

## Support Matrix

| Source shape | Known-good Claude Code versions | Validity rule |
| --- | --- | --- |
| `package/cli.js` exists in `@anthropic-ai/claude-code` tarball | `2.1.112` | Copy `package/cli.js`; no native extraction is involved. |
| Wrapper package declares a platform optional dependency with a Bun standalone binary | `2.1.132`, `2.1.133`, `2.1.181`, `2.1.197`, `2.1.199`, `2.1.201`, `2.1.210`, `2.1.212`, `2.1.215`, `2.1.216`, `2.1.226` | Extract the entrypoint from the native package's Bun standalone module graph. Treat `>=2.1.132 <2.2.0` as provisional until smoke-tested and recorded. |
| Claude direct-download manifest exposes platform Bun standalone binaries | `2.1.132`, `2.1.133`, `2.1.181`, `2.1.197`, `2.1.199`, `2.1.201`, `2.1.208`, `2.1.210`, `2.1.212`, `2.1.215`, `2.1.216`, `2.1.220`, `2.1.251`, `2.1.258`, `2.1.260`, `2.1.263`, `2.1.266`, `2.1.267`, `2.1.268`, `2.1.273`, `2.1.281`, `2.1.282`, `2.1.285`, `2.1.290`, `2.1.293`, `2.1.296`, `2.1.301`, `2.1.304`, `2.1.310`, `2.1.318`, `2.1.325`, `2.1.332`, `2.1.337` | Download `https://downloads.claude.ai/claude-code-releases/<version>/<platform>/claude`, verify the manifest checksum, then extract the same Bun standalone module graph. |

## Bun Standalone Layout

`tools/lib/extract-bun-standalone.ts` supports only
`bun-standalone-module-graph-v1`, this observed layout:

```text
[payload bytes][32-byte Offsets extern struct]["\n---- Bun! ----\n"]
```

The extractor must fail closed when it cannot prove the layout:

| Check | Required behavior |
| --- | --- |
| Trailer placement | Scan for valid trailer/offset pairs; do not assume EOF. |
| Offsets size | Require the 32-byte `Offsets` structure. |
| Module record size | Require 52-byte module records. |
| Entrypoint | Require `entrypointId` to point inside the module table with nonempty source, and reject `BUNAOT01` payloads with any empty `loader=1` JavaScript record. |
| Embedded paths | Normalize Bun root prefixes and reject empty, absolute, parent-relative, or NUL-containing paths. |

Reject cached stages when `cli.js`, `graph-manifest.json`, or any declared `graph/<platform>/cli.js` is missing or empty.
Remove prior stage outputs before re-materializing so an aborted extraction cannot leave a half-valid stage directory behind.
Upstream releases from `2.1.339` through `2.1.347` embed `BUNAOT01` ahead-of-time native images with zero-byte `loader=1` JavaScript records on both canonical platforms (`2.1.337` is the last observed JS-bearing release).
The npm platform binaries match the direct downloads by SHA-256.
A generated dispatcher cannot supply the missing patch input.

## Materialization Contract

Released graphs MUST expose embedded text assets as UTF-8 bytes.

| Loader | Materialization | Failure boundary |
| --- | --- | --- |
| JavaScript (`1`) | Rewrite Bun-root specifiers to graph-relative paths and relocate standalone plugin worker URL metadata relative to its materialized module. | Unresolved specifier or parse failure. |
| File asset (`5`) | Decompress Zstandard-framed text without renaming; preserve non-framed bytes, including binary assets. | Decompression failure or compressed text with invalid UTF-8. |
| Native binary (`10`) | Preserve bytes. | None beyond inventory integrity. |
| Plain text (`13`) | Decode the record's encoding into UTF-8; route runtime references to a byte-identical `.embedded.txt` sidecar. | Unknown encoding, invalid text, or sidecar collision. |

The worker-URL materialization policy is `canonical-dual-graph-worker-urls-v3`.
Reject cached earlier policies so an existing graph cannot silently retain broken native virtual-tree worker addresses.
Resolve only executable `HOOKS_WORKER_URL` metadata and require its worker to exist in the graph inventory.
Preserve the worker and its complete imported graph in every release payload.

Original asset paths MUST remain available for audit.
Plain-text runtime paths MUST use the recorded `runtimePath` sidecar,
even when the original extension is executable (`.js`, `.mjs`, or `.cjs`).
Never infer an embedded resource's loader from its extension:
loading an embedded skill script must return its text, not execute its CLI.
Text encoding is the module record's byte at offset `48`:
`0` UTF-8 bytes, `1` Latin-1, `2` UTF-16LE.
Preserve native byte hashes separately from the decoded UTF-8 hashes.
The disk text loader's module namespace MUST be unwrapped to the original string value.
Determine file-asset compression from frame magic, never from the loader or extension.
The upstream runtime accepts compressed or identity-encoded bytes;
raw font assets MUST retain their identity encoding and byte hashes.

`graph-manifest.json` MUST bind both representations for every file:

- upstream encoding, byte count, and SHA-256;
- materialized encoding, byte count, and SHA-256;
- deterministic transformation identifier.
- plain-text runtime sidecar path, with bytes identical to the materialized asset.

Regression tests MUST import a text-loader executable-extension fixture in a child process
with Claude CLI arguments and prove it returns text without running the script.

## Manifest Contract

`TARGET_SOURCE=<npm|direct> just stage <version>` must write
`staging/<version>/stage-manifest.json` with:

| Field | Meaning |
| --- | --- |
| `channel` | `npm` or `direct`. |
| `source` | `wrapper-cli` or `native-bun-standalone`. |
| `platformPackage` | Native optional package used, when any. |
| `directPlatform` | Direct-download platform used, when any. |
| `nativeBinarySha256` | Verified native binary hash when native extraction was used. |
| `entrypointSha256` | Extracted JS entrypoint hash. |
| `graph-manifest.json` | Upstream and materialized hashes for every dual-graph file. |
| `extractionSupport.knownGood` | `true` only for versions listed in this rule. |
| `extractionSupport.contract` | The current support matrix embedded in the tool. |
| `extractionSupport.bunStandaloneLayout` | Layout details when native extraction was used. |

If `knownGood` is `false`, the staged bundle is usable for investigation but
not an audit-grade target until `just verify`, `just render <version>`,
`just smoke <version>`, `just patch-test <version>`, and this rule is updated.

Direct `bun run tools/patch/stage-claude-code.ts ...` use is for tool
debugging. `just stage` owns the canonical staged target path; platform audit
uses separate side-by-side cache paths under `staging/<version>/platform-audit/`
so Linux and Darwin extractions do not overwrite the selected target bundle.
Use `just platform-patch-test <version>` when checking whether patch locators
and patch TOML tests pass across the maintained direct-download platforms.
