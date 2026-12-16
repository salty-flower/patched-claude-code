// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
var f=()=>{return};function euc(e){f=e}function pR(e,t){let n=f();if(n===void 0)return e;let o=n.get(e);if(o===void 0)o=t(e),n.set(e,o);return o}function tpe(e){if(e instanceof Map)return new Map([...e].map(([t,n])=>[t,tpe(n)]));if(e instanceof Set)return new Set(e);if(Array.isArray(e))return e.map((t)=>tpe(t));if(typeof e==="object"&&e!==null&&Object.getPrototypeOf(e)===Object.prototype){let t=Object.entries(e).map(([n,o])=>[n,tpe(o)]);return Object.fromEntries(t)}return e}function B_l(e){let t=new Map,n=new Map;return new Proxy(e,{get(o,r){if(t.has(r))return t.get(r);let c=Reflect.get(o,r);if(typeof c!=="object"||c===null)return c;let p=n.get(r);if(p?.of!==c)p={of:c,copy:tpe(c)},n.set(r,p);return p.copy},set(o,r,c){return t.set(r,c),!0},deleteProperty(o,r){return t.set(r,void 0),!0}})}
export{euc,pR,tpe,B_l};
