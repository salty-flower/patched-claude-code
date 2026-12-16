// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{mE}from"./chunk-9vf5ftvd.js";import{TYe,vYe}from"./chunk-n1nfzdb5.js";import{r7e,mst}from"./chunk-9kekh9m1.js";var CUe=2000,$J="[line break] ";function AEt(t,e=0){let n=CUe+(t.startsWith($J,e)?$J.length:0),c=t.slice(e,e+TYe);for(let o of c.matchAll(r7e)){if(o.index>=n)break;n+=o[0].length-1}if(t.length-e<=n)return{code:t.slice(e),truncatedChars:0};let i=t.slice(e,e+n+10),r=mE(mst(i,n));return{code:r,truncatedChars:t.length-e-r.length}}function fUt(t){return` \u2026 [+${t} chars]`}function WZt(t){return!t.startsWith(" ")&&(AEt(t,1).truncatedChars>0||vYe.test(t))}function QUo(t){return t.length>CUe&&t.split(`
`).some((e)=>AEt(e).truncatedChars>0)}
export{CUe,$J,AEt,fUt,WZt,QUo};
