// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{k}from"./chunk-dw4qt6hy.js";import{lh,cO}from"./chunk-rqwjmpjc.js";import{iIt}from"./chunk-qgzwvj5t.js";import{tB}from"./chunk-8e7jc4cp.js";import{V}from"./chunk-81xagee8.js";import{v}from"./chunk-942w3q9z.js";import{basename as m}from"path";var i="bot_protected_tengu_tidy_meteor";async function eGo(){if(v()==="windows"||!V(i,{safe:!0}))return lh();let t=await iIt(),r=tB();try{cO(r)}catch(e){throw Error("",{cause:t??k(e)??`Folder ${m(r)} in your temp folder can't be used. Remove it, or restart with CLAUDE_CODE_TMPDIR set to a folder only you can write.`})}return r}
export{eGo};
