// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Tye,ei}from"./chunk-vef8k11y.js";import{_}from"./chunk-6h7haswc.js";import{j8}from"./chunk-tece53qa.js";import{V}from"./chunk-81xagee8.js";var e=/\u2028|\u2029/g,o="tengu_sober_inkwell";function t(){return V(o,{safe:!0})}function k8i(n){return _(n).replace(e,(r)=>r==="\u2028"?"\\u2028":"\\u2029")}function i9(n){if(t())return j8(_(n));return k8i(n)}function xQt(n){let r=i9(n)+`
`;Tye.frameBeingWritten=r;try{ei(r)}finally{Tye.frameBeingWritten=void 0}}function E8i(n,r){if(t())return j8(_(n,null,r));return _(n,null,r)}
export{k8i,i9,xQt,E8i};
