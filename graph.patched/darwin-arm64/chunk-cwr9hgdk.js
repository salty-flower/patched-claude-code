// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{at}from"./chunk-23k6rn55.js";import{_J}from"./chunk-jc2hmmtn.js";import{hot}from"./chunk-hhzayt8a.js";var Isr="mixed";function vjn(n,e){let r=at(e)?.toLowerCase();return r===void 0||r===n?n:n===void 0?r:Isr}function iGd(n){return n==="none"}function gke(n,e,r){if(r?.restricted)return n===void 0?{retentionOwner:r,otherwise:e?"none":"unknown"}:Isr;return n===void 0?e?"none":"unknown":n===Isr?Isr:{organizationUuid:n}}function Rjn(n){return gke(bIt(n),/"type":"(?:user|assistant)"/.test(n),hot(n))}function bIt(n){let e;for(let r of n.split(`
`))if(r.includes('"type":"hybrid-organization"'))e=vjn(e,_J(r,"hybrid-organization","organizationUuid"));return e}
export{Isr,vjn,iGd,gke,Rjn,bIt};
