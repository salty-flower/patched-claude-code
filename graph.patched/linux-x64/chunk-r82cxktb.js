// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{sV}from"./chunk-xxj981cp.js";import{Nr}from"./chunk-zbv50q6e.js";import{b}from"./chunk-rrfbwyvc.js";var r="claude/structuredContentJsonBase64",cUn="toolbox.text_blocks_left_out";function TBa(t){return{["claude/structuredContentJsonBase64"]:Buffer.from(t,"utf8").toString("base64")}}var o=/^[A-Za-z0-9+/]*={0,2}$/;function pRe(t){return sV()&&b(t)&&typeof Nr(t,r)==="string"&&Object.keys(t).length===1}function Kln(t){if(!pRe(t))return;let n=t[r];if(n.length%4!==0||!o.test(n))return;let e=Buffer.from(n,"base64").toString("utf8");return e.trim()?e:void 0}
export{cUn,TBa,pRe,Kln};
