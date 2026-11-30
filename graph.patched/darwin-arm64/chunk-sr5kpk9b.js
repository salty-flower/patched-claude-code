// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{R6}from"./chunk-338bq1qc.js";import{Or}from"./chunk-hbrwk192.js";import{E}from"./chunk-vp0h7dqq.js";var r="claude/structuredContentJsonBase64",cAr="toolbox.text_blocks_left_out",o=/^[A-Za-z0-9+/]*={0,2}$/;function MOl(t){return{[r]:Buffer.from(t,"utf8").toString("base64")}}function X$e(t){return R6()&&E(t)&&typeof Or(t,r)==="string"&&Object.keys(t).length===1}function LVt(t){if(!X$e(t))return;let n=t[r];if(n.length%4!==0||!o.test(n))return;let e=Buffer.from(n,"base64").toString("utf8");return e.trim()?e:void 0}
export{cAr,MOl,X$e,LVt};
