// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
var f=()=>{return};function alc(e){f=e}function lR(e,t){let n=f();if(n===void 0)return e;let o=n.get(e);if(o===void 0)o=t(e),n.set(e,o);return o}function Kfe(e){if(e instanceof Map)return new Map([...e].map(([t,n])=>[t,Kfe(n)]));if(e instanceof Set)return new Set(e);if(Array.isArray(e))return e.map((t)=>Kfe(t));if(typeof e==="object"&&e!==null&&Object.getPrototypeOf(e)===Object.prototype){let t=Object.entries(e).map(([n,o])=>[n,Kfe(o)]);return Object.fromEntries(t)}return e}function mhl(e){let t=new Map,n=new Map;return new Proxy(e,{get(o,r){if(t.has(r))return t.get(r);let c=Reflect.get(o,r);if(typeof c!=="object"||c===null)return c;let p=n.get(r);if(p?.of!==c)p={of:c,copy:Kfe(c)},n.set(r,p);return p.copy},set(o,r,c){return t.set(r,c),!0},deleteProperty(o,r){return t.set(r,void 0),!0}})}
export{alc,lR,Kfe,mhl};
