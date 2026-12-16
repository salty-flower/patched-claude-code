// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
var V7t=String.raw`\$\{([A-Za-z_][A-Za-z0-9_]*)(?::-[^}]*)?\}`;function SOs(n){return n.lastIndexOf("}")+1}function s(n,e){let r=SOs(n);return n.slice(0,r).replace(new RegExp(V7t,"g"),e)+n.slice(r)}function Sye(n){return new RegExp(V7t).test(n.slice(0,SOs(n)))}function K7t(n){let e=[],r=0;for(let t of n.slice(0,SOs(n)).matchAll(new RegExp(V7t,"g")))e.push(n.slice(r,t.index)),r=t.index+t[0].length;return e.push(n.slice(r)),e}function JOo(n){return s(n,(e)=>"x".repeat(e.length))}function pNt(n){return s(n,(e,r)=>`\${${r}}`)}export{V7t,SOs,Sye,K7t,JOo,pNt};
