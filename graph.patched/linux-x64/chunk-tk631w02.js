// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{d}from"./chunk-8wjf2a0h.js";import{t}from"./chunk-625sh1p3.js";import{s}from"./chunk-xc5r471z.js";import{B9}from"./chunk-w9a7qkz7.js";import{QOi,mge,HGt,c_}from"./chunk-bqhgd24a.js";async function Uri(r,o){if(s.CLAUDE_CODE_SYNC_PLUGIN_INSTALL||!B9())return t("plugin worktree hooks not registered ahead of the worktree: startup lists no plugins here"),"skipped";try{if(await HGt(r))mge(),c_("registerWorktreeHooksAhead: seed marketplaces registered")}catch(e){t(`seed marketplaces not registered ahead of the worktree: ${d(e)}`,{level:"warn"})}try{return await QOi(r,o),"registered"}catch(e){return t(`plugin worktree hooks not registered ahead of the worktree (a plugin's WorktreeCreate or WorktreeRemove hook will not run): ${d(e)}`,{level:"warn"}),"failed"}}
export{Uri};
