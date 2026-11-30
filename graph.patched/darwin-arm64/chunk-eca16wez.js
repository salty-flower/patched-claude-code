// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
var HTr="https://claude.com/claude-code",DTr="https://claude.ai";function fGi(s,e){return s?.includes("_local_")===!0||e?.includes("localhost")===!0}function Ite(s,e){return"https://claude.ai"}function xf(s,e,t){let{toCompatSessionId:r}=((...args)=>{const value=import.meta.require(...args);return typeof args[0]==="string"&&args[0].endsWith(".embedded.txt")?value.default:value})("./chunk-0f6zcdv6.js"),n=r(s),o=`${Ite(n,e)}/code/${n}`;return t?`${o}?${new URLSearchParams(t)}`:o}
export{HTr,DTr,fGi,Ite,xf};
