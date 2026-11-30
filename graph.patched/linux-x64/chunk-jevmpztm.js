// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{pt}from"./chunk-9khvbj98.js";import{iZ}from"./chunk-fn7g10bh.js";var nDo="mixed";function Jyn(n,r){let i=pt(r)?.toLowerCase();return i===void 0||i===n?n:n===void 0?i:nDo}function WUl(n){return n==="none"}function J_e(n,r){return n===void 0?r?"none":"unknown":n===nDo?nDo:{organizationUuid:n}}function Qyn(n){return J_e(uOt(n),/"type":"(?:user|assistant)"/.test(n))}function uOt(n){let r;for(let i of n.split(`
`))if(i.includes('"type":"hybrid-organization"'))r=Jyn(r,iZ(i,"hybrid-organization","organizationUuid"));return r}
export{nDo,Jyn,WUl,J_e,Qyn,uOt};
