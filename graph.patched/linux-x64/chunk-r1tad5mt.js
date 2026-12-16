// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{vo}from"./chunk-s91452mx.js";import{h_e,Nqn,Zil}from"./chunk-wgyfc7jj.js";import{xit}from"./chunk-jaxrbt15.js";import{aor,Q0e}from"./chunk-fcv79rqh.js";import{Bm}from"./chunk-2g5mx34m.js";import{DSn}from"./chunk-n4y2rq2z.js";var HE="main";function d2t(n,e){return`<${xit} from="${Bm(n)}">
${MFn(e)}
</${xit}>`}function MFn(n){return DSn(n)}function Cts({from:n,senderTaskId:e,notes:o,report:s,flagged:t}){let i=o.filter(Boolean).join(`
`),a=Nqn(s),d=i===""?a:`${h_e(i)}
${a}`,g=MFn(d),r=Zil(g);return{value:d2t(n,d),origin:{kind:"peer",from:n,senderTaskId:e,body:g,handback:!0,...t&&{flagged:!0},...r?.note!==void 0&&{handbackNote:r.note},...r!==void 0&&{handbackReportText:r.report}}}}var p=new RegExp(`^((?:${Q0e.map(vo).join("|")})?(?:<${xit} [^>\\n]*>\\n)?)([^]*?)((?:\\n</${xit}>)?(?:${aor.map(vo).join("|")})?)$`);function mNa(n){let[,e="",o="",s=""]=p.exec(n)??[],t=Zil(o);return t&&{open:e,...t,close:s}}
export{HE,d2t,MFn,Cts,mNa};
