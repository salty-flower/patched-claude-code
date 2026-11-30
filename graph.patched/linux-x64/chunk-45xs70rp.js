// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{L,d}from"./chunk-8wjf2a0h.js";import{t,fy}from"./chunk-625sh1p3.js";import{A}from"./chunk-04a43aph.js";import{Pto}from"./chunk-4qhgm6sv.js";import{Kv}from"./chunk-agb7j3mh.js";import{isAbsolute as a}from"path";function xto(r,s,c,n){if(Kv(),A()==="windows"||!a(r))return;let o,e;try{if(n)e=process.cwd(),fy(n);process.execve(r,s,Pto(c)),t(`execve(${r}) returned \u2014 handing back to the caller`,{level:"warn"})}catch(i){o=L(i),t(`execReplaceProcess: ${d(i)} \u2014 handing the error back to the caller`,{level:"warn"})}finally{if(e!==void 0)try{fy(e)}catch{}}return o}
export{xto};
