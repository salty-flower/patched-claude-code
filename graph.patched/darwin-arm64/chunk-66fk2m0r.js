// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Me}from"./chunk-jfqjzvxk.js";import{Iyt}from"./chunk-hbrwk192.js";import{Em}from"./chunk-ta4hymjj.js";function t(){return process.stdout.isTTY===!0&&process.stderr.isTTY===!0}function e(r,n,i){return i===void 0||t()&&(i===""||!Em())?`${r} ${n}`:i+n}function Bx(r,n){return e(Me.tick,r,n)}function Sd(r,n){return e(Me.cross,r,n)}function _y(r,n){return e(Me.warning,r,n)}function hPn(r){return`${t()?Me.circle:Me.cross} ${r}`}function G0(r){return`  ${t()?Iyt:Me.pointer} ${r}`}function vz(r,n){return Bx(t()?r.replace(/^Successfully (\p{Ll})/u,(i,s)=>s.toUpperCase()):r,n)}
export{Bx,Sd,_y,hPn,G0,vz};
