// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{sr}from"./chunk-ahbn20h1.js";import{st}from"./chunk-qznjcrwt.js";import{VA,Le}from"./chunk-fdg4p1w5.js";import{Oe}from"./chunk-hh0bkqsx.js";import{stripVTControlCharacters as i}from"util";function slt(t,e=3){let r=t.map((s)=>sr(i(s)).trim()),o=r.slice(0,e).join(", "),n=r.length-e;return n>0?`${o} (${n} more)`:o}function dcs(t=Number.POSITIVE_INFINITY){try{if(!Le.isSandboxingEnabled())return;let e=Le.getDeniesDroppedForAnotherHost();if(e.length===0)return;let r=`The sandbox would contact that computer before each command, so it leaves these entries out. An entry that the list calls a ${Oe} rule or an ${st} rule still applies to the file tools. To have the sandbox block the paths, start Claude Code in a folder on that computer.`;return{issue:`Sandbox deny paths on another computer are not enforced, so sandboxed commands are not blocked from them: ${slt(e,t)}`,fix:e.some((o)=>o.endsWith(" from policySettings"))?`${r} If an administrator manages the entries from policySettings, tell them that the sandbox does not enforce these.`:r}}catch(e){VA(e,"deniesOnAnotherHostNotDescribed");return}}function Vvi(){let t=dcs(3);if(t)process.stderr.write(`
\u26A0 ${t.issue}
  ${t.fix} \`claude doctor\` lists every entry.

`)}
export{slt,dcs,Vvi};
