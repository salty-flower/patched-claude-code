// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{re}from"./chunk-b4hgyr1n.js";import{yY}from"./chunk-chxe00ea.js";function r(n){return re(n)===0&&yY("a"+n)!=="a"}function HTo(n){if(n.length<2||n.charCodeAt(0)<=127)return n;let i=0;for(let e of n){if(!r(e))break;i+=e.length}if(i===0)return n;let o=i;while(o<n.length){let e=String.fromCodePoint(n.codePointAt(o));if(o+=e.length,re(e)>0){if(o===n.length&&n.charCodeAt(i-1)===8205)return n;let t=n.slice(i,o)+n.slice(0,i)+n.slice(o);return re(t)===re(n)?t:n}}return n}
export{HTo};
