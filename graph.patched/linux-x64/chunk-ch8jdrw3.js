// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{_X}from"./chunk-ep78artf.js";import{yA}from"./chunk-xv20h9sv.js";import{ihe}from"./chunk-dctcnvg7.js";import{skt,IE}from"./chunk-mtbedh8k.js";import{he}from"./chunk-gfea5xef.js";var p="bot_protected_tengu_merry_rainbow";function EUt(){return he(p,{safe:!0})}function csi(t,r){let e=skt(t,r);return r==="prompt"&&IE(e)==="bash"&&EUt()?` ${e}`:e}function Plr(t){return!ihe(yA(t).text,null)||!EUt()}function pWa(t){return Plr(t)?t:` ${t}`}function okt(t){let r=o(t);return/^\s/.test(r)&&r.trimStart().startsWith("/")&&EUt()}function o(t){return yA(t.replace(_X,"")).text}function n(t){return o(t).trim().toLowerCase()}function mWa(t,r){let e=n(r);return t?.find((i)=>n(i.label)===e)}
export{EUt,csi,Plr,pWa,okt,mWa};
