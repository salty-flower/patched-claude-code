// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Me}from"./chunk-jfqjzvxk.js";import{fyt}from"./chunk-rkap53dk.js";import{Em}from"./chunk-9zfmkh3k.js";function t(){return process.stdout.isTTY===!0&&process.stderr.isTTY===!0}function e(r,n,i){return i===void 0||t()&&(i===""||!Em())?`${r} ${n}`:i+n}function $x(r,n){return e(Me.tick,r,n)}function yd(r,n){return e(Me.cross,r,n)}function my(r,n){return e(Me.warning,r,n)}function KPn(r){return`${t()?Me.circle:Me.cross} ${r}`}function jH(r){return`  ${t()?fyt:Me.pointer} ${r}`}function y2(r,n){return $x(t()?r.replace(/^Successfully (\p{Ll})/u,(i,s)=>s.toUpperCase()):r,n)}
export{$x,yd,my,KPn,jH,y2};
