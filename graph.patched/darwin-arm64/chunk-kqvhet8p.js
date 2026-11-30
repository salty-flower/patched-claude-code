// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
var sSt=String.raw`\$\{([A-Za-z_][A-Za-z0-9_]*)(?::-[^}]*)?\}`;function Mle(e){return new RegExp(sSt).test(e)}function x0t(e){let n=[],r=0;for(let t of e.matchAll(new RegExp(sSt,"g")))n.push(e.slice(r,t.index)),r=t.index+t[0].length;return n.push(e.slice(r)),n}function Aeo(e){return e.replace(new RegExp(sSt,"g"),(n)=>"x".repeat(n.length))}function iSt(e){return e.replace(new RegExp(sSt,"g"),(n,r)=>`\${${r}}`)}
export{sSt,Mle,x0t,Aeo,iSt};
