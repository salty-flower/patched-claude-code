// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{G8}from"./chunk-s91452mx.js";import{db}from"./chunk-mwmz1mec.js";import{rAe}from"./chunk-1pwpy81a.js";import{RUt,WA}from"./chunk-x5ejejpp.js";import{V}from"./chunk-81xagee8.js";var p="bot_protected_tengu_merry_rainbow";function NQt(){return V(p,{safe:!0})}function N7i(t,r){let e=RUt(t,r);return r==="prompt"&&WA(e)==="bash"&&NQt()?` ${e}`:e}function U$o(t){return!rAe(db(t).text,null)||!NQt()}function OWl(t){return U$o(t)?t:` ${t}`}function CUt(t){let r=o(t);return/^\s/.test(r)&&r.trimStart().startsWith("/")&&NQt()}function o(t){return db(t.replace(G8,"")).text}function n(t){return o(t).trim().toLowerCase()}function IWl(t,r){let e=n(r);return t?.find((i)=>n(i.label)===e)}
export{NQt,N7i,U$o,OWl,CUt,IWl};
