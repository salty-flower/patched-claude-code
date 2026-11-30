// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{wK}from"./chunk-xe92xwx7.js";import{Po}from"./chunk-rkap53dk.js";import{E}from"./chunk-jy8bh45d.js";var r="claude/structuredContentJsonBase64",rAo="toolbox.text_blocks_left_out",o=/^[A-Za-z0-9+/]*={0,2}$/;function wRl(t){return{[r]:Buffer.from(t,"utf8").toString("base64")}}function F$e(t){return wK()&&E(t)&&typeof Po(t,r)==="string"&&Object.keys(t).length===1}function lVt(t){if(!F$e(t))return;let n=t[r];if(n.length%4!==0||!o.test(n))return;let e=Buffer.from(n,"base64").toString("utf8");return e.trim()?e:void 0}
export{rAo,wRl,F$e,lVt};
