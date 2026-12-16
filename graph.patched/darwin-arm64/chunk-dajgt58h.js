// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Eo}from"./chunk-9vf5ftvd.js";import{E_e,k4n,adl}from"./chunk-3xr5683t.js";import{Git}from"./chunk-4crffn9k.js";import{Mrr,f0e}from"./chunk-qbqk1ff2.js";import{jm}from"./chunk-3r469671.js";import{uwn}from"./chunk-q53d9cfz.js";var NA="main";function j6t(n,e){return`<${Git} from="${jm(n)}">
${T1n(e)}
</${Git}>`}function T1n(n){return uwn(n)}function sos({from:n,senderTaskId:e,notes:o,report:s,flagged:t}){let i=o.filter(Boolean).join(`
`),a=k4n(s),d=i===""?a:`${E_e(i)}
${a}`,g=T1n(d),r=adl(g);return{value:j6t(n,d),origin:{kind:"peer",from:n,senderTaskId:e,body:g,handback:!0,...t&&{flagged:!0},...r?.note!==void 0&&{handbackNote:r.note},...r!==void 0&&{handbackReportText:r.report}}}}var p=new RegExp(`^((?:${f0e.map(Eo).join("|")})?(?:<${Git} [^>\\n]*>\\n)?)([^]*?)((?:\\n</${Git}>)?(?:${Mrr.map(Eo).join("|")})?)$`);function G1a(n){let[,e="",o="",s=""]=p.exec(n)??[],t=adl(o);return t&&{open:e,...t,close:s}}
export{NA,j6t,T1n,sos,G1a};
