// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Mye,ni}from"./chunk-61bc9zsg.js";import{_}from"./chunk-nr4akrds.js";import{Y8}from"./chunk-rdtzmcha.js";import{K}from"./chunk-81dhvhjc.js";var e=/\u2028|\u2029/g,o="tengu_sober_inkwell";function t(){return K(o,{safe:!0})}function sYi(n){return _(n).replace(e,(r)=>r==="\u2028"?"\\u2028":"\\u2029")}function p7(n){if(t())return Y8(_(n));return sYi(n)}function nZt(n){let r=p7(n)+`
`;Mye.frameBeingWritten=r;try{ni(r)}finally{Mye.frameBeingWritten=void 0}}function iYi(n,r){if(t())return Y8(_(n,null,r));return _(n,null,r)}
export{sYi,p7,nZt,iYi};
