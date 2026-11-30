// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{s}from"./chunk-xc5r471z.js";import{t}from"./chunk-625sh1p3.js";import{It,ye}from"./chunk-6bm6jz2w.js";import{RG,mct,QF,nue}from"./chunk-z2hgkt87.js";import{da}from"./chunk-x10td8jw.js";var a9o="https://clau.de/chrome/permissions",m={install:RG,reconnect:mct,permissions:a9o};async function Pgd({mcpClients:i,atStartup:a}){let l=await nue().catch((e)=>(t(`[Claude in Chrome] Extension detection failed: ${e instanceof Error?e.message:String(e)}`,{level:"error"}),!1)),o=ye(),r=i.some((e)=>e.name===da&&e.type==="connected"),n=o.chromeExtension?.pairedDeviceName;return{allowed:QF(),subscriber:It(),wsl:s.isWslEnvironment(),installed:l,connected:r,...r&&n&&{paired_browser:n},enabled_by_default:o.claudeInChromeDefaultEnabled??!1,at_startup:await a(o.claudeInChromeDefaultEnabled===!0),urls:{...m}}}
export{a9o,Pgd};
