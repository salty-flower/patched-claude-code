// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{d}from"./chunk-gxs6n6hw.js";import{t}from"./chunk-nr4akrds.js";import{r}from"./chunk-3sgya0kt.js";import{nX}from"./chunk-hzffgjcb.js";import{YTa,Rve,Jrn,HS}from"./chunk-872997pb.js";async function S7i(o,a,i){if(r.CLAUDE_CODE_SYNC_PLUGIN_INSTALL||!nX())return t("plugin worktree hooks not registered ahead of the worktree: startup lists no plugins here"),"skipped";try{if(await Jrn(o))Rve(),HS("registerWorktreeHooksAhead: seed marketplaces registered")}catch(e){t(`seed marketplaces not registered ahead of the worktree: ${d(e)}`,{level:"warn"})}try{return await YTa(o,a,i),"registered"}catch(e){return t(`plugin worktree hooks not registered ahead of the worktree (a plugin's WorktreeCreate or WorktreeRemove hook will not run): ${d(e)}`,{level:"warn"}),"failed"}}
export{S7i};
