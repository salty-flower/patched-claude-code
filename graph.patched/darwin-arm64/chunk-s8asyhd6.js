// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{s}from"./chunk-e49737k9.js";import{t}from"./chunk-7f9wwz2z.js";import{It,ye}from"./chunk-0sar3p2s.js";import{L2,Mct,n$,_ue}from"./chunk-a43z2hyg.js";import{da}from"./chunk-mb2hfdd1.js";var VYr="https://clau.de/chrome/permissions",m={install:L2,reconnect:Mct,permissions:VYr};async function Fyd({mcpClients:i,atStartup:a}){let l=await _ue().catch((e)=>(t(`[Claude in Chrome] Extension detection failed: ${e instanceof Error?e.message:String(e)}`,{level:"error"}),!1)),o=ye(),r=i.some((e)=>e.name===da&&e.type==="connected"),n=o.chromeExtension?.pairedDeviceName;return{allowed:n$(),subscriber:It(),wsl:s.isWslEnvironment(),installed:l,connected:r,...r&&n&&{paired_browser:n},enabled_by_default:o.claudeInChromeDefaultEnabled??!1,at_startup:await a(o.claudeInChromeDefaultEnabled===!0),urls:{...m}}}
export{VYr,Fyd};
