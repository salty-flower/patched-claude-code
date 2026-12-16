// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{je}from"./chunk-h9831q9w.js";import{MMt}from"./chunk-9kekh9m1.js";import{Xm}from"./chunk-k2z23x42.js";function t(){return process.stdout.isTTY===!0&&process.stderr.isTTY===!0}function e(r,n,i){return i===void 0||t()&&(i===""||!Xm())?`${r} ${n}`:i+n}function UP(r,n){return e(je.tick,r,n)}function hc(r,n){return e(je.cross,r,n)}function d_(r,n){return e(je.warning,r,n)}function VQn(r){return`${t()?je.circle:je.cross} ${r}`}function u7(r){return`  ${t()?MMt:je.pointer} ${r}`}function f5(r,n){return UP(t()?r.replace(/^Successfully (\p{Ll})/u,(i,s)=>s.toUpperCase()):r,n)}
export{UP,hc,d_,VQn,u7,f5};
