# Claude Code 2.1.358 `IOPlatformUUID` RegExp and Machine-ID Call-Chain Audit

## Governing verdict

The open static observation for the compiled `IOPlatformUUID` RegExp in Claude Code `2.1.358` (`darwin-arm64` file offset `0x5214790`, `linux-x64` file offset `0x6a13f5c`) requires **no new native or Mod patch**:

- **Sole `RegExp` consumer (`fn#515577` Darwin / `fn#513365` Linux)**: local host-confinement check for `~/.claude/state/unattended-serving-consent.json` during opt-in `claude remote-control` consent sealing (`0` executions in normal CLI/TUI/SDK sessions; `0` network egress; patching it out would weaken local consent confinement across copied `~/.claude` directories).
- **OpenTelemetry `HostDetector` (`fn#515901` + `fn#123621` Darwin / `fn#513689` + `fn#121576` Linux)**: separate `String.prototype.includes("IOPlatformUUID")` / `/etc/machine-id` path under `cachedTelemetryResource`, already **unreachable pre-construction** behind active Tier-1 OTel initialization cuts on both platforms.

## Exact `IOPlatformUUID` RegExp provenance

| Field | `darwin-arm64` (`82c0947e...`) | `linux-x64` (`b4867406...`) |
| --- | --- | --- |
| Pattern bytes in `BUNAOT01` `Text` | `0x5214790` (`Text + 0x7a5740`) | `0x6a13f5c` (`Text + 0xb56e5c`) |
| Literal pattern (`43` bytes, flags `""`) | `"\"IOPlatformUUID\"\\s*=\\s*\"([0-9A-Fa-f-]{8,})\""` | `"\"IOPlatformUUID\"\\s*=\\s*\"([0-9A-Fa-f-]{8,})\""` |
| `StringHeader` / `Strings` IDs | `StringHeader[154576]` (`0x25bd0`), `Strings[0x22bf0]` | `StringHeader[153526]` (`0x257b6`), `Strings[0x22784]` |
| `RegExps` 32-byte record | `RegExp[7499]` (`0x1d4b`) @ `0x5ef65e0` | `RegExp[7479]` (`0x1d37`) @ `0x758c6b0` |
| Sole RegExp allocator callsite | `body#156117` (`fn#515577`) @ `0xcf66d14` (`movz w1, #0x1d4b`) | `body#154882` (`fn#513365`) @ `0xdb80c7d` (`mov $0x1d37, %esi`) |
| Module init & consent state anchor | `body#6615..6617` (`fn#121443..121465`, `unattended-serving-consent.json`) | `body#6804..6806` (`fn#119398..119420`, `unattended-serving-consent.json`) |

### Transitive caller chain for `RegExp[7499]` / `RegExp[7479]`

1. `body#156117` (`fn#515577` Darwin) / `body#154882` (`fn#513365` Linux): runs `/usr/sbin/ioreg -rd1 -c IOPlatformExpertDevice` on `process.platform === "darwin"` (or reads `/etc/machine-id` on Linux), extracts capture group 1 via `RegExp[7499]` / `RegExp[7479]`, and throws `"ioreg gave no answer"` on non-zero exit or regex miss.
2. `body#156116` (`fn#121446`) -> `body#156113` (`fn#121444` Darwin) / `body#154881` (`fn#119401`) -> `body#154878` (`fn#119399` Linux): memoizes the local host identifier for unattended-serving state.
3. `body#247596` (`fn#526194` Darwin) / `body#247225` (`fn#524074` Linux): atomically writes `~/.claude/state/unattended-serving-consent.json` (`unattended-serving:v1:auto-arm-classifier`) and `~/.claude/state/unattended-serving-runs/*.json`.
4. Top-level entrypoints: `body#247597` (`fn#526195`, interactive `"Allow it? (y/N) "` prompt) and `body#310403` (`fn#533642`, `claude remote-control --only-plugins <plugin>`) on Darwin; `body#247227` (`fn#524076`) and `body#309636` (`fn#531528`) on Linux.

## Complete cross-check of adjacent `ioreg` and `machine-id` surfaces

| Surface | `darwin-arm64` bodies | `linux-x64` bodies | Role and disposition |
| --- | --- | --- | --- |
| Unattended remote-control local consent confinement (`IOPlatformUUID` RegExp) | `body#6615..6621`, `body#156113..156124` (`fn#515577`) | `body#6804..6809`, `body#154878..154889` (`fn#513365`) | Local-only `~/.claude/state/unattended-serving-consent.json` host binding during `claude remote-control`; keep intact |
| OpenTelemetry `HostDetector` (`host.id` resource detector) | `body#157857` (`fn#515901`), `body#157978` (`fn#123621`), `body#35567` (`fn#123494`) | `body#156618` (`fn#513689`), `body#156739` (`fn#121576`), `body#28495` (`fn#121449`) | Already dead pre-construction via `tier1.otel.init.{initialize_telemetry_async,initialize_beta_tracing,configure_global_context}` |
| macOS screen-lock probe (`IOConsoleLocked` / `CGSSessionScreenIsLocked`) | `body#283627` (`fn#529877`) | `body#283233` (`fn#527753`) | Local session lock-state check via `/usr/sbin/ioreg`; zero UUID extraction |
| macOS reduced-motion accessibility probe (`prefersReducedMotion`) | `body#136310` (`fn#512554`) | — | Local UI motion preference check via `/usr/sbin/ioreg` and `/usr/bin/defaults`; benign |
| Local lockfile PID-domain disambiguation (`pidDomain` / `pidSpace`) | `body#8308` (`fn#504908`) | `body#6260` (`fn#503077`), `body#284789` (`fn#528070`) | Local `/etc/machine-id` + `/proc/self/ns/pid` owner check for `.oauth_refresh.lock.owner`, UDS keys, session registry, and cron locks across container mounts; local-only |
| Opt-in `remote-control` bridge tag (`machine-id:<id>`) | `body#56668`, `body#56681`, `body#57718` (`fn#526288`) | `body#58594` (`fn#524167`) | Uses config-stored `remoteControlMachineId` (not `IOPlatformUUID` or `/etc/machine-id`) only inside `claude remote-control` (`a2` admission scope) |
