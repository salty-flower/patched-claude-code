// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{d}from"./chunk-kn4g4q73.js";import{t}from"./chunk-7f9wwz2z.js";import{s}from"./chunk-e49737k9.js";import{JY}from"./chunk-9ew7jhcn.js";import{GMi,xge,dGt,f_}from"./chunk-yc52gktf.js";async function Fri(r,o){if(s.CLAUDE_CODE_SYNC_PLUGIN_INSTALL||!JY())return t("plugin worktree hooks not registered ahead of the worktree: startup lists no plugins here"),"skipped";try{if(await dGt(r))xge(),f_("registerWorktreeHooksAhead: seed marketplaces registered")}catch(e){t(`seed marketplaces not registered ahead of the worktree: ${d(e)}`,{level:"warn"})}try{return await GMi(r,o),"registered"}catch(e){return t(`plugin worktree hooks not registered ahead of the worktree (a plugin's WorktreeCreate or WorktreeRemove hook will not run): ${d(e)}`,{level:"warn"}),"failed"}}
export{Fri};
