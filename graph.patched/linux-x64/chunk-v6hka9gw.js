// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{d}from"./chunk-dw4qt6hy.js";import{t}from"./chunk-6h7haswc.js";import{r}from"./chunk-yqe5b9pc.js";import{q7}from"./chunk-6sqn551m.js";import{fva,hCe,mrn,CS}from"./chunk-e7v5b1rc.js";async function I3i(o,a,i){if(r.CLAUDE_CODE_SYNC_PLUGIN_INSTALL||!q7())return t("plugin worktree hooks not registered ahead of the worktree: startup lists no plugins here"),"skipped";try{if(await mrn(o))hCe(),CS("registerWorktreeHooksAhead: seed marketplaces registered")}catch(e){t(`seed marketplaces not registered ahead of the worktree: ${d(e)}`,{level:"warn"})}try{return await fva(o,a,i),"registered"}catch(e){return t(`plugin worktree hooks not registered ahead of the worktree (a plugin's WorktreeCreate or WorktreeRemove hook will not run): ${d(e)}`,{level:"warn"}),"failed"}}
export{I3i};
