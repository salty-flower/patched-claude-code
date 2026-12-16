// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
var JJo="Claude Code",Tns="https://claude.com/claude-code",Ans="https://claude.ai";function o$a(e,s){return e?.includes("_local_")===!0||s?.includes("localhost")===!0}function vQ(e,s){return"https://claude.ai"}function Bp(e,s,t){let{toCompatSessionId:r}=((...args)=>{const value=import.meta.require(...args);return typeof args[0]==="string"&&args[0].endsWith(".embedded.txt")?value.default:value})("./chunk-1cda84g8.js"),n=r(e),o=`${vQ(n,s)}/code/${n}`;return t?`${o}?${new URLSearchParams(t)}`:o}
export{JJo,Tns,Ans,o$a,vQ,Bp};
