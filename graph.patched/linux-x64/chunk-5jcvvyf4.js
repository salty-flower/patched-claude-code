// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{readdir as s,stat as i}from"fs/promises";import{join as e}from"path";var Lxt=".claude-plugin",om=e(Lxt,"plugin.json"),lIe="plugin.json",MVe=e(Lxt,"marketplace.json"),PVn=["commands","skills","agents","hooks","themes","output-styles","monitors","workflows"],a=["SKILL.md",".mcp.json",".lsp.json"],Mqt=[Lxt,...PVn,...a];async function Egn(n){return(await s(n)).filter((t)=>!r(t)).some(yOs)}async function XPr(n){let o=(await s(n,{withFileTypes:!0})).filter((t)=>!r(t.name));if(o.some((t)=>t.name===".claude-plugin"))return n;if(o.length===1&&o[0].isDirectory()){let t=e(n,o[0].name);if(await u(e(t,".claude-plugin")))return t;if(!yOs(o[0].name)&&await Egn(t))return t}return n}function yOs(n){return Mqt.includes(n)}function JMl(n){return PVn.includes(n)}async function u(n){try{return await i(n),!0}catch{return!1}}function r(n){return n==="__MACOSX"||n===".DS_Store"}
export{Lxt,om,lIe,MVe,PVn,Mqt,Egn,XPr,yOs,JMl};
