// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{b}from"./chunk-8wjf2a0h.js";import{A}from"./chunk-04a43aph.js";import{Mp,eF}from"./chunk-tx7xtvk5.js";import{Ryn}from"./chunk-757mw3zq.js";import{Zie}from"./chunk-9xengmvc.js";import{he}from"./chunk-gfea5xef.js";import{basename as i}from"path";var m="bot_protected_tengu_tidy_meteor";async function Hci(){if(A()==="windows"||!he(m,{safe:!0}))return Mp();let t=await Ryn(),r=Zie();try{eF(r)}catch(e){throw Error("",{cause:t??b(e)??`Folder ${i(r)} in your temp folder can't be used. Remove it, or restart with CLAUDE_CODE_TMPDIR set to a folder only you can write.`})}return r}export{Hci};
