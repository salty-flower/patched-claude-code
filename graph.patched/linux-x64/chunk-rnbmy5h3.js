// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
function Koe(n){let t=0;for(let r=0;r<n.length;r++)t=(t<<5)-t+n.charCodeAt(r)|0;return t}function Cq(n){return Bun.hash(n).toString()}function MNt(n,t){return Bun.hash(t,Bun.hash(n)).toString()}
export{Koe,Cq,MNt};
