// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{at}from"./chunk-8j8rfzrq.js";import{cJ}from"./chunk-xebb1s39.js";import{Vnt}from"./chunk-hjxz5aa4.js";var srr="mixed";function Djn(n,e){let r=at(e)?.toLowerCase();return r===void 0||r===n?n:n===void 0?r:srr}function Z1d(n){return n==="none"}function rke(n,e,r){if(r?.restricted)return n===void 0?{retentionOwner:r,otherwise:e?"none":"unknown"}:srr;return n===void 0?e?"none":"unknown":n===srr?srr:{organizationUuid:n}}function Ljn(n){return rke(qOt(n),/"type":"(?:user|assistant)"/.test(n),Vnt(n))}function qOt(n){let e;for(let r of n.split(`
`))if(r.includes('"type":"hybrid-organization"'))e=Djn(e,cJ(r,"hybrid-organization","organizationUuid"));return e}
export{srr,Djn,Z1d,rke,Ljn,qOt};
