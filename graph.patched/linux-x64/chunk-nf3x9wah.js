// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{r}from"./chunk-yqe5b9pc.js";import{t}from"./chunk-6h7haswc.js";import{Ot,ye}from"./chunk-v1kyay09.js";import{ha}from"./chunk-y5rkjbq4.js";import{mxt,_W,cbe}from"./chunk-bdv2j0gp.js";import{V4}from"./chunk-26tamc04.js";var uFs="https://clau.de/chrome/permissions",m={install:V4,reconnect:mxt,permissions:uFs};async function nCc({mcpClients:i,atStartup:a}){let l=await cbe().catch((e)=>(t(`[Claude in Chrome] Extension detection failed: ${e instanceof Error?e.message:String(e)}`,{level:"error"}),!1)),o=ye(),n=i.some((e)=>e.name===ha&&e.type==="connected"),s=o.chromeExtension?.pairedDeviceName;return{allowed:_W(),subscriber:Ot(),wsl:r.isWslEnvironment(),installed:l,connected:n,...n&&s&&{paired_browser:s},enabled_by_default:o.claudeInChromeDefaultEnabled??!1,at_startup:await a(o.claudeInChromeDefaultEnabled===!0),urls:{...m}}}
export{uFs,nCc};
