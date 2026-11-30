// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{mi}from"./chunk-h5r42mbr.js";var g=/^[A-Za-z0-9][A-Za-z0-9-]*$/,a=new Set(["restricted"]),kUa=["system-prompt-file","append-system-prompt-file","append-subagent-system-prompt-file"];function hL(t,e){return`${t}=${e}`}function BXr(t,e){let n=String(e);if(n.length>1&&n.startsWith("-"))return[hL(t,n)];return[t,n]}function $ao(t,e,n){t.push(...BXr(`--${e}`,n))}function d7o(t,e,n,o){let i=0;for(let[r,s]of Object.entries(e)){if(!g.test(r)){o("malformed",JSON.stringify(r));continue}if(n.has(r)){o("blocked",r);continue}if(a.has(r)){if(!mi(String(s)))t.push(`--${r}`),i++;continue}if(s!=="")$ao(t,r,s),i++}return i}
export{kUa,hL,BXr,$ao,d7o};
