// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{AX}from"./chunk-rtrpjy8e.js";import{yC}from"./chunk-2zpkqm46.js";import{whe}from"./chunk-wjs2xd26.js";import{Tkt,ME}from"./chunk-bvwbyb2w.js";import{me}from"./chunk-qqdsv32d.js";var p="bot_protected_tengu_merry_rainbow";function XUt(){return me(p,{safe:!0})}function Lii(t,r){let e=Tkt(t,r);return r==="prompt"&&ME(e)==="bash"&&XUt()?` ${e}`:e}function wdo(t){return!whe(yC(t).text,null)||!XUt()}function iGa(t){return wdo(t)?t:` ${t}`}function vkt(t){let r=o(t);return/^\s/.test(r)&&r.trimStart().startsWith("/")&&XUt()}function o(t){return yC(t.replace(AX,"")).text}function n(t){return o(t).trim().toLowerCase()}function aGa(t,r){let e=n(r);return t?.find((i)=>n(i.label)===e)}
export{XUt,Lii,wdo,iGa,vkt,aGa};
