// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{kv}from"./chunk-snn8tefe.js";import{De,it}from"./chunk-qyjf3j8y.js";var r=[["text/html","html"],["application/json","json"],["text/json","json"],["text/","text"]];function dtl(e){let n=e.toLowerCase();return r.find(([t])=>n.includes(t))?.[1]??"other"}function MGe(e){if(!De(e))return!1;return kv(e["request-id"])}function Crt(e){if(!De(e))return{};return{requestIdPresent:MGe(e),responseContentType:dtl(String(e["content-type"]??""))}}function GEo(e){let n=it(e,"response");return De(n)?Crt(n.headers):{}}
export{dtl,MGe,Crt,GEo};
