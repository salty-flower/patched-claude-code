set shell := ["bash", "-euo", "pipefail", "-c"]
# Ubuntu 24.04 ships Just 1.21, which supports this setting only at file scope.
set positional-arguments

target := env_var_or_default("TARGET_VERSION", "2.1.337")
source := env_var_or_default("TARGET_SOURCE", "canonical")
platform := env_var_or_default("TARGET_PLATFORM", "darwin-arm64")
release_id := env_var_or_default("RELEASE_ID", "patch.local")
resume_transcript_timeout := env_var_or_default("RESUME_TRANSCRIPT_TIMEOUT_SECONDS", "16")

stage version=target source=source:
  tools/patch/resource-guard.sh bun run tools/patch/stage-target.ts --version "{{version}}" --source "{{source}}"

verify version=target source=source: (stage version source)
  tools/patch/resource-guard.sh bun run tools/patch/verify-patches.ts --against "staging/{{version}}/cli.js" --quiet-skips
  bun run tools/patch/check-native-extraction-contract.ts

render version=target source=source: (verify version source)
  tools/patch/resource-guard.sh bun run tools/patch/render-patched.ts "{{version}}" --skip-verify

# Check that every injected identifier resolves in the staged target. Runs
# against staging/<ver>/graph/, so it needs a staged graph, not a rendered one.
# Pass a platform as the second argument to check only that one.
symbol-verify version=target platform="":
  tools/patch/resource-guard.sh bun run tools/patch/verify-rendered-symbols.ts --version "{{version}}" {{ if platform == "" { "" } else { "--platform " + platform } }}

# Load every Layer-2 adapter and report the roles that no longer resolve in the
# staged target. Run this before tool-test on a bump: it names the broken
# (feature, platform, role) instead of leaving a stack trace per test file.
adapter-check version=target platform="":
  TARGET_VERSION="{{version}}" bun run tools/test/check-adapters.ts {{ if platform == "" { "" } else { "--platform " + platform } }}

tool-test version=target source=source: (stage version source)
  TARGET_VERSION="{{version}}" bun run --cwd tools test

smoke version=target source=source: \
  (render version source) \
  (smoke-rendered version)

smoke-rendered version=target:
  bun "staging/{{version}}/cli.patched.js" --version

patch-test version=target source=source: \
  (render version source) \
  (_patch-test-rendered version)

_patch-test-rendered version=target:
  tools/patch/resource-guard.sh bun run tools/test/run-patch-tests.ts --version "{{version}}" --bundle "staging/{{version}}/cli.patched.js"

obligation-check version=target:
  bun run tools/patch/verify-patch-obligations.ts --version "{{version}}" --mode coverage

obligation-evidence version=target audit_platform=platform:
  bun run tools/test/run-patch-obligation-evidence.ts --version "{{version}}" --platform "{{audit_platform}}"

obligation-admission version=target:
  bun run tools/patch/verify-patch-obligations.ts --version "{{version}}" --mode admission --evidence-dir "dist/patch-obligation-evidence/{{version}}"

api-stub-smoke version=target source=source resume_timeout=resume_transcript_timeout: \
  (render version source) \
  (_api-stub-smoke-rendered version resume_timeout)

_api-stub-smoke-rendered version=target resume_timeout=resume_transcript_timeout:
  # The feature gates below matter when this recipe is given an explicit older
  # version for diagnosis. They are constant true for the default target, so
  # they do not cost anything on a normal run.
  bun run tools/test/oauth-fable-tui-smoke.ts --bundle "staging/{{version}}/cli.patched.js"
  bun run tools/test/custom-model-slots-tui-smoke.ts --bundle "staging/{{version}}/cli.patched.js"
  bun run tools/test/model-effort-session-tui-smoke.ts --bundle "staging/{{version}}/cli.patched.js"
  bun run tools/test/statusline-permission-mode-tui-smoke.ts --bundle "staging/{{version}}/cli.patched.js"
  if bun tools/node_modules/semver/bin/semver.js "{{version}}" --range ">=2.1.281" >/dev/null; then bun run tools/test/agents-md-tui-smoke.ts --bundle "staging/{{version}}/cli.patched.js"; fi
  bun run tools/test/subagent-model-effort-smoke.ts --bundle "staging/{{version}}/cli.patched.js"
  bun run tools/test/tui-stub-smoke.ts --bundle "staging/{{version}}/cli.patched.js"
  if bun tools/node_modules/semver/bin/semver.js "{{version}}" --range ">=2.1.325" >/dev/null; then TARGET_VERSION="{{version}}" PCC_EMAIL_CONTEXT_BUNDLE="$PWD/staging/{{version}}/cli.patched.js" bun test --timeout 0 tools/test/account-email-context-runtime.test.ts; fi
  if bun tools/node_modules/semver/bin/semver.js "{{version}}" --range ">=2.1.310" >/dev/null; then bun run tools/test/web-search-model-tui-smoke.ts --bundle "staging/{{version}}/cli.patched.js"; fi
  bun run tools/test/ask-user-question-tui-smoke.ts --version "{{version}}" --bundle "staging/{{version}}/cli.patched.js"
  if bun tools/test/helpers/workflow-history-smoke-gate.ts "{{version}}"; then bun run tools/test/workflow-history-tui-smoke.ts --version "{{version}}" --bundle "staging/{{version}}/cli.patched.js"; else status=$?; [ "$status" -eq 1 ] || exit "$status"; fi
  bun run tools/test/builtin-skill-tui-smoke.ts --version "{{version}}" --bundle "staging/{{version}}/cli.patched.js"
  bun run tools/test/thinking-stream-tui-smoke.ts --bundle "staging/{{version}}/cli.patched.js"
  if bun tools/node_modules/semver/bin/semver.js "{{version}}" --range ">=2.1.304" >/dev/null; then bun run tools/test/thinking-summaries-tui-smoke.ts --bundle "staging/{{version}}/cli.patched.js"; fi
  bun run tools/test/resume-transcript-tui-smoke.ts --bundle "staging/{{version}}/cli.patched.js" --timeout-seconds "{{resume_timeout}}"
  bun run tools/test/background-agent-interrupt-pty.ts --bundle "staging/{{version}}/cli.patched.js"

agent-interrupt-playground version=target source=source: (render version source)
  bun run tools/test/interactive-agent-interrupt-stub.ts --bundle "staging/{{version}}/cli.patched.js"

package version=target release_id=release_id source=source: \
  (render version source) \
  (_package-rendered version release_id)

_package-rendered version=target release_id=release_id: (obligation-admission version)
  bun run tools/patch/package-release.ts --version "{{version}}" --release-id "{{release_id}}"

release-source version=target release_id=release_id source=source: \
  (render version source) \
  (_release-source-rendered version release_id)

_release-source-rendered version=target release_id=release_id: \
  (_release-payload version release_id) \
  (_release-tag version release_id)

ci-release-audit version=target release_id=release_id source=source: \
  (ci-runtime-audit version source) \
  (tool-test version source) \
  (ci-package-audit version release_id)

ci-runtime-audit version=target source=source: \
  (render version source) \
  (prompt-identity-check version) \
  (smoke-rendered version) \
  (_patch-test-rendered version) \
  (_api-stub-smoke-rendered version resume_transcript_timeout)

ci-package-audit version=target release_id=release_id: \
  (_package-rendered version release_id) \
  (_release-source-rendered version release_id)
  test -s cli.js
  test -s manifest.json
  test -s package.json
  test -x bin/claude-patched
  test -s prompts/catalog/manifest.json
  bun ./cli.js --version
  git ls-tree -r --name-only "claude-code-{{version}}-{{release_id}}" > source-tag-files.txt
  shopt -s nullglob globstar; catalog_files=(prompts/catalog/manifest.json prompts/catalog/gaps.json prompts/catalog/entries/**/*.md); { printf '%s\n' bin/claude-patched cli.js flake.lock flake.nix manifest.json package.json runtime/bun-ant-cell-segmenter.ts runtime/macos-keychain.ts runtime/release-integrity.ts runtime/system-prompt-overrides.ts; printf '%s\n' "${catalog_files[@]}"; for payload_file in prompts/builtin-skills/**/* patch-obligations/**/* graph.patched/**/* graph/**/*; do [[ -f "$payload_file" ]] && printf '%s\n' "$payload_file"; done; } | sort > expected-source-tag-files.txt
  diff -u expected-source-tag-files.txt source-tag-files.txt

prompt-catalog version=target release_id=release_id:
  bun run tools/patch/extract-prompt-catalog.ts --version "{{version}}" --release-id "{{release_id}}"

prompt-identity-draft version previous_version:
  bun run tools/patch/reconcile-prompt-identities.ts --version "{{version}}" --previous-version "{{previous_version}}"

prompt-identity-prepare version=target:
  bun run tools/patch/prepare-prompt-identity-bump.ts --version "{{version}}"

prompt-identity-check version=target:
  tools/patch/resource-guard.sh bun run tools/patch/check-prompt-identities.ts --version "{{version}}"

prompt-identity-audit *args:
  bun run tools/patch/audit-prompt-identity-history.ts {{args}}

prompt-identity-finalize draft:
  bun run tools/patch/finalize-prompt-identities.ts "{{draft}}"

bump-prepare version=target source=source:
  tools/patch/resource-guard.sh bun run tools/patch/prepare-target-bump.ts --version "{{version}}" --source "{{source}}"

_release-payload version=target release_id=release_id:
  bun run tools/patch/write-source-release.ts --version "{{version}}" --release-id "{{release_id}}"

_release-tag version=target release_id=release_id:
  bun run tools/patch/create-source-tag.ts --version "{{version}}" --release-id "{{release_id}}"

detect-upstream *args:
  bun run tools/patch/detect-upstream.ts {{args}}

check:
  if [[ "$(uname -sm)" == "Linux x86_64" ]]; then just aot-test; fi
  prek run --all-files

release-dry version=target release_id=release_id source=source:
  #!/usr/bin/env bash
  set -euo pipefail
  exec tools/patch/resource-guard.sh bash -c '
    set -euo pipefail
    lock_path="${PATCHED_CC_HEAVY_LOCK_PATH:-${TMPDIR:-/tmp}/patched-claude-code-heavy.lock}"
    exec 9>"$lock_path"
    echo "waiting for heavy-build lock: $lock_path" >&2
    flock -w 3600 9
    export PATCHED_CC_HEAVY_LOCK_HELD=1 PATCHED_CC_HEAVY_LOCK_PATH="$lock_path"
    just render "{{version}}" "{{source}}"
    just smoke-rendered "{{version}}"
    just _patch-test-rendered "{{version}}"
    just _package-rendered "{{version}}" "{{release_id}}"
  '

platform-audit version=target:
  bun run tools/platform/platform-audit.ts --version "{{version}}"

platform-patch-test version=target:
  #!/usr/bin/env bash
  set -euo pipefail
  for audit_platform in darwin-arm64 linux-x64; do
    echo "==> patch-test {{version}} from direct ${audit_platform}"
    TARGET_SOURCE=direct TARGET_PLATFORM="${audit_platform}" just patch-test "{{version}}"
  done

alignment-report version=target:
  bun run tools/reconstruct/alignment-report.ts --target "staging/{{version}}/cli.js" --target-label "{{version}}"

typecheck:
  bun run --cwd tools typecheck

aot-probe input="staging/2.1.358/platform-merge/linux-x64/claude":
  bun tools/patch/aot-linux.ts probe {{quote(input)}}

aot-build input="staging/2.1.358/platform-merge/linux-x64/claude":
  bun tools/patch/aot-linux.ts build {{quote(input)}}

aot-verify input="staging/2.1.358/platform-merge/linux-x64/claude":
  bun tools/patch/aot-linux.ts verify {{quote(input)}}

aot-darwin-probe input="staging/2.1.358/platform-merge/darwin-arm64/claude":
  bun tools/patch/aot-darwin.ts probe {{quote(input)}}

aot-darwin-build input="staging/2.1.358/platform-merge/darwin-arm64/claude":
  bun tools/patch/aot-darwin.ts build {{quote(input)}}

aot-darwin-verify input="staging/2.1.358/platform-merge/darwin-arm64/claude":
  bun tools/patch/aot-darwin.ts verify {{quote(input)}}

aot-darwin-functional-test: aot-darwin-verify
  bun test ./tools/test/aot-darwin-functional.test.ts

aot-darwin-keychain-test: aot-darwin-verify
  bun test ./tools/test/aot-darwin-keychain.test.ts

aot-darwin-controls: aot-darwin-probe aot-darwin-build aot-darwin-verify
  bun test ./tools/test/aot-per-model-prepare-options.test.ts ./tools/test/aot-tls-probe.test.ts ./tools/test/aot-xray.test.ts ./tools/test/aot/xray-privacy.test.ts ./tools/test/aot-egress-gate.test.ts

aot-darwin-test: aot-darwin-controls
  bun test ./tools/test/aot-darwin-privacy.test.ts ./tools/test/aot-darwin-functional.test.ts ./tools/test/aot-darwin-keychain.test.ts

aot-darwin-obligation-evidence output="dist/patch-obligation-evidence/2.1.358/darwin-arm64-aot.json":
  bun tools/patch/aot-darwin-admission-proposal.ts evidence --output {{quote(output)}}

aot-darwin-admission-proposal *args:
  bun tools/patch/aot-admission.ts --receipt dist/aot/2.1.358/darwin-arm64/receipt.json --propose --report-only {{args}}

aot-linux-admission-proposal *args:
  bun tools/patch/aot-admission.ts --receipt dist/aot/2.1.358/linux-x64/receipt.json --propose --report-only {{args}}

aot-linux-obligation-evidence output="dist/patch-obligation-evidence/2.1.358/linux-x64-aot.json":
  bun tools/patch/aot-linux-admission-proposal.ts evidence --output {{quote(output)}}

aot-bump-preflight *args:
  bun tools/debug/aot-bump-preflight.ts {{args}}

aot-tls-inspect input="" *args="":
  #!/usr/bin/env bash
  set -euo pipefail
  bin={{quote(input)}}
  if [[ -z "$bin" ]]; then
    if [[ "$(uname -sm)" == "Linux x86_64" ]]; then
      bin="dist/aot/2.1.358/linux-x64/claude"
    else
      bin="dist/aot/2.1.358/darwin-arm64/claude"
    fi
  fi
  bun tools/debug/aot-tls-probe.ts inspect "$bin" {{args}}

aot-tls-probe *args:
  bun tools/debug/aot-tls-probe.ts {{args}}

aot-xray *args:
  bun tools/debug/aot-xray.ts "$@"

aot-egress-gate *args:
  #!/usr/bin/env bash
  set -euo pipefail
  if [[ "$(uname -sm)" == "Linux x86_64" ]]; then
    default_baseline="docs/records/2026-12-28-aot-egress-baseline-2.1.358-linux-x64.json"
  else
    default_baseline="docs/records/2026-12-28-aot-egress-baseline-2.1.358-darwin-arm64.json"
  fi
  set -- {{args}}
  has_explicit_mode=false
  for arg in "$@"; do
    if [[ "$arg" == "--baseline" || "$arg" == "--write-baseline" || "$arg" == "-h" || "$arg" == "--help" ]]; then
      has_explicit_mode=true
    fi
  done
  if [[ "$has_explicit_mode" == "false" ]]; then
    bun tools/debug/aot-egress-gate.ts --baseline "$default_baseline" --summary "$@"
  else
    bun tools/debug/aot-egress-gate.ts --summary "$@"
  fi

aot-darwin-admission *args:
  bun tools/patch/aot-admission.ts --receipt dist/aot/2.1.358/darwin-arm64/receipt.json {{args}}

aot-darwin-package *args:
  bun tools/patch/aot-release-package.ts --platform darwin-arm64 {{args}}

aot-admission *args:
  bun tools/patch/aot-admission.ts {{args}}

aot-package *args:
  bun tools/patch/aot-release-package.ts {{args}}

aot-package-test: aot-verify
  bun test ./tools/test/aot/package.test.ts

aot-smoke: aot-verify
  bun test ./tools/test/aot/smoke.test.ts

aot-test: aot-probe aot-build aot-smoke
  AOT_REQUIRE_PRODUCER_SILENCE=1 bun test ./tools/test/aot-workflows.test.ts ./tools/test/aot-obligations.test.ts ./tools/test/aot-target-lockfile.test.ts ./tools/test/aot/privacy.test.ts ./tools/test/aot/mods.test.ts ./tools/test/aot/routing-context.test.ts ./tools/test/aot/native-tools.test.ts ./tools/test/aot/native-agent-history.test.ts ./tools/test/aot/native-picker-effort.test.ts ./tools/test/aot/native-statusline.test.ts ./tools/test/aot/native-thinking.test.ts
  bun test ./tools/test/aot/replay.test.ts ./tools/test/aot/telemetry-lifecycle.test.ts ./tools/test/aot/tier1-surfaces.test.ts ./tools/test/aot/worker-entrypoints.test.ts
  bun test ./tools/test/aot/tier1-recorder-closures.test.ts ./tools/test/aot/tier1-exporter-trace-closures.test.ts ./tools/test/aot/tier1-survey-closures.test.ts
  bun test ./tools/test/aot/package.test.ts
  bun test ./tools/test/aot-image.test.ts ./tools/test/aot-seam-finder.test.ts ./tools/test/aot-bump-preflight.test.ts ./tools/test/aot-per-model-prepare-options.test.ts ./tools/test/aot-tls-probe.test.ts ./tools/test/aot-xray.test.ts ./tools/test/aot/xray-privacy.test.ts ./tools/test/aot-egress-gate.test.ts ./tools/test/aot-macho.test.ts ./tools/test/aot-darwin-privacy.test.ts ./tools/test/aot-darwin-functional.test.ts ./tools/test/aot-darwin-keychain.test.ts
  tools/node_modules/.bin/biome check tools/patch/aot-*.ts tools/patch/aot tools/debug/aot tools/debug/aot-*.ts tools/debug/aot-xray.ts tools/debug/aot/xray.ts runtime/aot tools/test/aot tools/test/helpers/darwin-isolated-env.ts tools/test/helpers/oracle-evidence.ts tools/test/aot-obligations.test.ts tools/test/aot-target-lockfile.test.ts tools/test/aot-per-model-prepare-options.test.ts tools/test/aot-workflows.test.ts tools/test/aot-macho.test.ts tools/test/aot-seam-finder.test.ts tools/test/aot-bump-preflight.test.ts tools/test/aot-tls-probe.test.ts tools/test/aot-xray.test.ts tools/test/aot-egress-gate.test.ts tools/test/aot-darwin-privacy.test.ts tools/test/aot-darwin-functional.test.ts tools/test/aot-darwin-keychain.test.ts tools/debug/check-aot-survey.ts tools/test/background-agent-interrupt-pty.ts

# Run the paired privacy gate alone against the verified package.
aot-producer-check: aot-verify
  AOT_REQUIRE_PRODUCER_SILENCE=1 bun test ./tools/test/aot/privacy.test.ts
