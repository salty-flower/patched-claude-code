// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
var Cvo="https://claude.com/claude-code",Rvo="https://claude.ai";function EWi(s,e){return s?.includes("_local_")===!0||e?.includes("localhost")===!0}function wte(s,e){return"https://claude.ai"}function Rf(s,e,t){let{toCompatSessionId:r}=((...args)=>{const value=import.meta.require(...args);return typeof args[0]==="string"&&args[0].endsWith(".embedded.txt")?value.default:value})("./chunk-1ndj44d0.js"),n=r(s),o=`${wte(n,e)}/code/${n}`;return t?`${o}?${new URLSearchParams(t)}`:o}
export{Cvo,Rvo,EWi,wte,Rf};
