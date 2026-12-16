// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{pv}from"./chunk-s91452mx.js";import{m7e,h7e}from"./chunk-9fdfdass.js";import{z8e,tst}from"./chunk-mwmz1mec.js";var cBe=2000,IJ="[line break] ";function rvt(t,e=0){let n=cBe+(t.startsWith(IJ,e)?IJ.length:0),c=t.slice(e,e+m7e);for(let o of c.matchAll(z8e)){if(o.index>=n)break;n+=o[0].length-1}if(t.length-e<=n)return{code:t.slice(e),truncatedChars:0};let i=t.slice(e,e+n+10),r=pv(tst(i,n));return{code:r,truncatedChars:t.length-e-r.length}}function WUt(t){return` \u2026 [+${t} chars]`}function mZt(t){return!t.startsWith(" ")&&(rvt(t,1).truncatedChars>0||h7e.test(t))}function JUo(t){return t.length>cBe&&t.split(`
`).some((e)=>rvt(e).truncatedChars>0)}
export{cBe,IJ,rvt,WUt,mZt,JUo};
