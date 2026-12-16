// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{M}from"./chunk-gxs6n6hw.js";import{$N,ye,Zu}from"./chunk-zcwbv349.js";import{_}from"./chunk-nr4akrds.js";import{i}from"./chunk-9yd6jbks.js";import{js}from"./chunk-b9w1jwkf.js";function XRr(r,n){let t=o(),s=[js.subscribe(()=>r()),n?.subscribe(()=>r())??(()=>{}),$N(()=>{try{let e=o();if(e!==t)t=e,r()}catch(e){i(M(e))}})];return()=>s.forEach((e)=>e())}function o(){try{let r=Zu();return _([ye().mcpServers??{},r.mcpServers??{},r.disabledMcpServers??[],r.enabledMcpServers??[]])}catch(r){i(M(r));return}}
export{XRr};
