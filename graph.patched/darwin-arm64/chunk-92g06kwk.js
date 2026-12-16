// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{ho}from"./chunk-rdtzmcha.js";import{nt}from"./chunk-w32zmm28.js";import{Tk,Oe}from"./chunk-e46qzywj.js";import{Te}from"./chunk-xt55rb3p.js";import{stripVTControlCharacters as i}from"util";function ETt(t,e=3){let r=t.map((s)=>ho(i(s)).trim()),o=r.slice(0,e).join(", "),n=r.length-e;return n>0?`${o} (${n} more)`:o}function IYs(t=Number.POSITIVE_INFINITY){try{if(!Oe.isSandboxingEnabled())return;let e=Oe.getDeniesDroppedForAnotherHost();if(e.length===0)return;let r=`The sandbox would contact that computer before each command, so it leaves these entries out. An entry that the list calls a ${Te} rule or an ${nt} rule still applies to the file tools. To have the sandbox block the paths, start Claude Code in a folder on that computer.`;return{issue:`Sandbox deny paths on another computer are not enforced, so sandboxed commands are not blocked from them: ${ETt(e,t)}`,fix:e.some((o)=>o.endsWith(" from policySettings"))?`${r} If an administrator manages the entries from policySettings, tell them that the sandbox does not enforce these.`:r}}catch(e){Tk(e,"deniesOnAnotherHostNotDescribed");return}}function owa(){let t=IYs(3);if(t)process.stderr.write(`
\u26A0 ${t.issue}
  ${t.fix} \`claude doctor\` lists every entry.

`)}
export{ETt,IYs,owa};
