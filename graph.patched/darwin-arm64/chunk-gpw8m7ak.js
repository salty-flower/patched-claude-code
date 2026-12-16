// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{k}from"./chunk-gxs6n6hw.js";import{uh,fO}from"./chunk-05b24ytg.js";import{PIt}from"./chunk-q9by424c.js";import{iU}from"./chunk-17b6wdzg.js";import{K}from"./chunk-81dhvhjc.js";import{E}from"./chunk-sqsdnyej.js";import{basename as m}from"path";var i="bot_protected_tengu_tidy_meteor";async function oGo(){if(E()==="windows"||!K(i,{safe:!0}))return uh();let t=await PIt(),r=iU();try{fO(r)}catch(e){throw Error("",{cause:t??k(e)??`Folder ${m(r)} in your temp folder can't be used. Remove it, or restart with CLAUDE_CODE_TMPDIR set to a folder only you can write.`})}return r}
export{oGo};
