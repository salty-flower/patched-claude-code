// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{r}from"./chunk-3sgya0kt.js";import{t}from"./chunk-nr4akrds.js";import{Ot,ye}from"./chunk-zcwbv349.js";import{ga}from"./chunk-49fbxjjk.js";import{BHt,Aj,Ebe}from"./chunk-4emvr1d8.js";import{nK}from"./chunk-wbwbymzs.js";var A1s="https://clau.de/chrome/permissions",m={install:nK,reconnect:BHt,permissions:A1s};async function YHc({mcpClients:i,atStartup:a}){let l=await Ebe().catch((e)=>(t(`[Claude in Chrome] Extension detection failed: ${e instanceof Error?e.message:String(e)}`,{level:"error"}),!1)),o=ye(),n=i.some((e)=>e.name===ga&&e.type==="connected"),s=o.chromeExtension?.pairedDeviceName;return{allowed:Aj(),subscriber:Ot(),wsl:r.isWslEnvironment(),installed:l,connected:n,...n&&s&&{paired_browser:s},enabled_by_default:o.claudeInChromeDefaultEnabled??!1,at_startup:await a(o.claudeInChromeDefaultEnabled===!0),urls:{...m}}}
export{A1s,YHc};
