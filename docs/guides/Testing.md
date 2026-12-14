# 运行与维护测试

## 版本局部证据与行为契约

Patch TOML 保存 minified locator、replacement 和当前／旧符号断言。
TypeScript 行为测试必须选择当前 target 和 platform 的 active entry；不得因找不到实现而回退到旧版本。
使用 `tools/test/helpers/patch-contract.ts` 的 `activePatch` 检查选择唯一性，
使用 `captureIdentifier` 从 repo-authored snippet 的语义位置取得依赖名称。
外部依赖可以 stub；被验证的逻辑必须执行真实 replacement 或 transform，不能在测试内复制一份实现。
Capabilities 测试从当前平台 graph 的唯一 locator 定位原生函数，
用 `tools/test/helpers/patched-function.ts` 按语法树边界提取并应用 replacement；缺少 graph、匹配缺失或重复必须失败。

| 验证内容 | 执行位置 |
| --- | --- |
| 当前 replacement 是否完整写入、旧符号是否移除 | `just patch-test <version>`，逐 entry、逐 platform 执行 TOML 断言 |
| 注入标识符在 edit 后作用域是否绑定、新增 `import` 导出是否存在 | `just symbol-verify <version> [platform]`（CI `linux-release-audit` 自动执行）；substring／literal／regex 记为 unchecked，见 [rendered-symbol-verifier](../records/2026-12-07-rendered-symbol-verifier.md) |
| Layer-2 测试 adapter 的目标文件与原生符号绑定 | `just adapter-check <version> [platform]`（CI `linux-release-audit` 与 `just bump-prepare` 自动执行），逐 `(feature, platform, role)` 报告失效绑定；所有 16 个原生特征测试均已迁入 Layer-2 adapter，Layer-1 边界由 `tools/test/adapter-boundary.test.ts` 强制拦截，见 [adapter-migration](../records/2026-12-14-adapter-migration.md) |
| `/later`、effort 和 capabilities 的行为、边界输入、状态优先级 | 当前 active-entry TypeScript tests |
| 原生 helper 的语义和实际调用链 | rendered bundle + localhost API stub／PTY；snippet tests 不能替代此层 |
| Statusline permission mode | `statusline-permission-mode.test.ts`: JSON serialization fixture using the active transform plus rendered PTY; full bundle rendering has a separate setup budget, and PTY interactions retain their 65-second watchdog; `api-stub-smoke` also exercises mode changes |
| 跨版本 prompt review | 历史 catalog 使用其记录的 ruleset；当前 catalog 必须使用当前 ruleset |

一个 static test 同时声明 `assert_contains` 和 `assert_not_contains` 时，两条都必须通过。
同一个 test 的 Darwin 命中不能满足 Linux 断言。
平台中立断言必须在两个 graph 上分别通过；缺少 graph 或 active entry 没有 tests 必须失败。
Statusline mode checks must inspect the JSON received by the command and the current TUI across `default → acceptEdits → plan → auto → default`.
A hook payload containing `permission_mode: undefined` or a stale value must not overwrite the current mode.
Matching the field name alone is insufficient behavioral evidence.

## 避免反复重跑

完整 suite 仍逐文件使用独立 Bun 进程、串行执行重测试，避免 bundle 内存累积和 render 争用。
默认执行完所有文件并汇总文件名、耗时和退出码；任一文件失败，suite 返回非零。
只需定位首次失败时，显式使用 `--fail-fast`。

```sh
just tool-test
bun tools/test/run-suite.ts --fail-fast
bun tools/test/run-suite.ts tools/test/model-effort-session.test.ts tools/test/later-command-patch.test.ts
bun test tools/test/later-command-patch.test.ts
```

指定文件的路径相对当前工作目录解析。
局部重跑用于诊断，不能代替提交前完整 suite 或 [release admission](../rules/Releases.md)。
当前 `/later` snippet tests 不再自行 render 双图；完整 patch tests 和 PTY matrix 分别验证字节应用与真实交互。
`/later` 测试自动在隔离的纽约时区子进程中验证 DST 边界，无需设置调用者的 `TZ`。
子进程必须使用固定时钟和实际 active transform，校验时区生效，并将超时或断言失败传回 suite。

## 防止测试给出错误结论

- 环境：测试拥有凭据来源，启动子进程前清除调用者 auth variables；不要把继承环境导致的失败归因于 sandbox。
- 时间：传入固定时钟与受控 timer，保持“同一毫秒”“未来非法日期”“DST gap”等反例可重复。
- Catalog：历史版本仍须通过 schema、manifest、ruleset 自校验、内容 hash 和版本检查；不能借兼容历史数据放松当前 catalog 校验。
- 失败汇总：保留完整输出；后续成功文件不得把整个 suite 的退出状态改成成功。

## Oracle 执行回执

`just obligation-evidence <version> <platform>` 使用隔离的临时目录收集逐项结果，生成 schema 2 receipt。
静态 oracle 关联 ledger 中当前 entry 的全部实际 TOML 测试结果；运行时 oracle 由断言完成后的 callback 报告。
Receipt 保留检查名称、逐 oracle evidence class 和 passed／failed／skipped，admission 不再按整份 receipt 的最高 class 推算覆盖。
找不到观察结果时记为 skipped 并失败；重跑开始时删除同一路径的旧 receipt，避免旧成功结果残留。

Keychain graph 测试只在临时渲染副本中追加测试导出，按当前 active patch 定位原生函数并保留模块依赖。
Mutation、legacy、resume 和 doctor 必须在真实 macOS 的独立测试 Keychain 上执行，不能由 plugin-eval 或 TUI startup 的成功替代。
预取测试逐条件启动新进程，在 subprocess 边界记录调用；无选择的对照必须触发默认读取，显式／materialized 选择必须没有读取尝试。
对照拦截默认读取，不获取用户默认 Keychain 的凭据。
失败传播测试在 preload 成功后移除测试 Keychain，再调用原生 OAuth saver 和 legacy delete 外层包装器；仅证明 preload 拒绝或底层 helper 抛错不算通过。
缺报、跳过或失败仍阻断 macOS evidence／release admission；不得调整 maintainer acknowledgement 或降低证据要求来绕过。
