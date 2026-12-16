// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
var g9t=String.raw`\$\{([A-Za-z_][A-Za-z0-9_]*)(?::-[^}]*)?\}`;function Gxs(n){return n.lastIndexOf("}")+1}function s(n,e){let r=Gxs(n);return n.slice(0,r).replace(new RegExp(g9t,"g"),e)+n.slice(r)}function cye(n){return new RegExp(g9t).test(n.slice(0,Gxs(n)))}function _9t(n){let e=[],r=0;for(let t of n.slice(0,Gxs(n)).matchAll(new RegExp(g9t,"g")))e.push(n.slice(r,t.index)),r=t.index+t[0].length;return e.push(n.slice(r)),e}function VPo(n){return s(n,(e)=>"x".repeat(e.length))}function BHt(n){return s(n,(e,r)=>`\${${r}}`)}export{g9t,Gxs,cye,_9t,VPo,BHt};
