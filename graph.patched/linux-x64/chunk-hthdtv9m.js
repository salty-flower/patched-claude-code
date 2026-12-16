// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{L}from"./chunk-dw4qt6hy.js";import{LN,ye,Tf}from"./chunk-v1kyay09.js";import{_}from"./chunk-6h7haswc.js";import{i}from"./chunk-j9mjsar2.js";import{js}from"./chunk-ngbr0b43.js";function sAr(r,n){let t=o(),s=[js.subscribe(()=>r()),n?.subscribe(()=>r())??(()=>{}),LN(()=>{try{let e=o();if(e!==t)t=e,r()}catch(e){i(L(e))}})];return()=>s.forEach((e)=>e())}function o(){try{let r=Tf();return _([ye().mcpServers??{},r.mcpServers??{},r.disabledMcpServers??[],r.enabledMcpServers??[]])}catch(r){i(L(r));return}}
export{sAr};
