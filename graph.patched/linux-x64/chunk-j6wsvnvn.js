// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{wC}from"./chunk-gt93hpx9.js";import{He,it}from"./chunk-rrfbwyvc.js";var r=[["text/html","html"],["application/json","json"],["text/json","json"],["text/","text"]];function $Ja(e){let n=e.toLowerCase();return r.find(([t])=>n.includes(t))?.[1]??"other"}function yze(e){if(!He(e))return!1;return wC(e["request-id"])}function crt(e){if(!He(e))return{};return{requestIdPresent:yze(e),responseContentType:$Ja(String(e["content-type"]??""))}}function vEo(e){let n=it(e,"response");return He(n)?crt(n.headers):{}}
export{$Ja,yze,crt,vEo};
