// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
var gZo="Claude Code",ars="https://claude.com/claude-code",lrs="https://claude.ai";function $Ua(e,s){return e?.includes("_local_")===!0||s?.includes("localhost")===!0}function OQ(e,s){return"https://claude.ai"}function Bp(e,s,t){let{toCompatSessionId:r}=((...args)=>{const value=import.meta.require(...args);return typeof args[0]==="string"&&args[0].endsWith(".embedded.txt")?value.default:value})("./chunk-mn07pwxf.js"),n=r(e),o=`${OQ(n,s)}/code/${n}`;return t?`${o}?${new URLSearchParams(t)}`:o}
export{gZo,ars,lrs,$Ua,OQ,Bp};
