// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Ws}from"./chunk-9wjmp5tb.js";var g=/^[A-Za-z0-9][A-Za-z0-9-]*$/,a=new Set(["restricted"]),c1l=["system-prompt-file","append-system-prompt-file","append-subagent-system-prompt-file"];function m$(t,e){return`${t}=${e}`}function kUs(t,e){let n=String(e);if(n.length>1&&n.startsWith("-"))return[m$(t,n)];return[t,n]}function FFo(t,e,n){t.push(...kUs(`--${e}`,n))}function EPr(t,e,n,o){let i=0;for(let[r,s]of Object.entries(e)){if(!g.test(r)){o("malformed",JSON.stringify(r));continue}if(n.has(r)){o("blocked",r);continue}if(a.has(r)){if(!Ws(String(s)))t.push(`--${r}`),i++;continue}if(s!=="")FFo(t,r,s),i++}return i}
export{c1l,m$,kUs,FFo,EPr};
