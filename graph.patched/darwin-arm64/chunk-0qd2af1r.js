// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{pt}from"./chunk-3zwng69k.js";import{yZ}from"./chunk-4267p1at.js";var dDr="mixed";function TSn(n,r){let i=pt(r)?.toLowerCase();return i===void 0||i===n?n:n===void 0?i:dDr}function oWl(n){return n==="none"}function uye(n,r){return n===void 0?r?"none":"unknown":n===dDr?dDr:{organizationUuid:n}}function CSn(n){return uye(LPt(n),/"type":"(?:user|assistant)"/.test(n))}function LPt(n){let r;for(let i of n.split(`
`))if(i.includes('"type":"hybrid-organization"'))r=TSn(r,yZ(i,"hybrid-organization","organizationUuid"));return r}
export{dDr,TSn,oWl,uye,CSn,LPt};
