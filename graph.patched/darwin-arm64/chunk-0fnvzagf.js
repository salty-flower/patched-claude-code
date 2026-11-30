// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{readdir as s,stat as i}from"fs/promises";import{join as e}from"path";var iOt=".claude-plugin",am=e(iOt,"plugin.json"),SIe="plugin.json",zVe=e(iOt,"marketplace.json"),gKn=["commands","skills","agents","hooks","themes","output-styles","monitors","workflows"],a=["SKILL.md",".mcp.json",".lsp.json"],aqt=[iOt,...gKn,...a];async function Xgn(n){return(await s(n)).filter((t)=>!r(t)).some($Is)}async function WPo(n){let o=(await s(n,{withFileTypes:!0})).filter((t)=>!r(t.name));if(o.some((t)=>t.name===".claude-plugin"))return n;if(o.length===1&&o[0].isDirectory()){let t=e(n,o[0].name);if(await u(e(t,".claude-plugin")))return t;if(!$Is(o[0].name)&&await Xgn(t))return t}return n}function $Is(n){return aqt.includes(n)}function cLl(n){return gKn.includes(n)}async function u(n){try{return await i(n),!0}catch{return!1}}function r(n){return n==="__MACOSX"||n===".DS_Store"}
export{iOt,am,SIe,zVe,gKn,aqt,Xgn,WPo,$Is,cLl};
