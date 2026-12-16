// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{pV}from"./chunk-8qs8arbh.js";import{Nr}from"./chunk-svk5bqjy.js";import{b}from"./chunk-qyjf3j8y.js";var r="claude/structuredContentJsonBase64",aUn="toolbox.text_blocks_left_out";function aja(t){return{["claude/structuredContentJsonBase64"]:Buffer.from(t,"utf8").toString("base64")}}var o=/^[A-Za-z0-9+/]*={0,2}$/;function TRe(t){return pV()&&b(t)&&typeof Nr(t,r)==="string"&&Object.keys(t).length===1}function Idn(t){if(!TRe(t))return;let n=t[r];if(n.length%4!==0||!o.test(n))return;let e=Buffer.from(n,"base64").toString("utf8");return e.trim()?e:void 0}
export{aUn,aja,TRe,Idn};
