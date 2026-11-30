// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{b}from"./chunk-kn4g4q73.js";import{C}from"./chunk-qg37gakr.js";import{Dp,nF}from"./chunk-v0wzt8pb.js";import{nSn}from"./chunk-9aesj5mt.js";import{uae}from"./chunk-3spk3m83.js";import{me}from"./chunk-qqdsv32d.js";import{basename as i}from"path";var m="bot_protected_tengu_tidy_meteor";async function nfi(){if(C()==="windows"||!me(m,{safe:!0}))return Dp();let t=await nSn(),r=uae();try{nF(r)}catch(e){throw Error("",{cause:t??b(e)??`Folder ${i(r)} in your temp folder can't be used. Remove it, or restart with CLAUDE_CODE_TMPDIR set to a folder only you can write.`})}return r}export{nfi};
