// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{D,d}from"./chunk-kn4g4q73.js";import{t,hy}from"./chunk-7f9wwz2z.js";import{C}from"./chunk-qg37gakr.js";import{Tnr}from"./chunk-6f1vt6a2.js";import{Vv}from"./chunk-0dmdm6m8.js";import{isAbsolute as a}from"path";function vnr(r,s,c,n){if(Vv(),C()==="windows"||!a(r))return;let o,e;try{if(n)e=process.cwd(),hy(n);process.execve(r,s,Tnr(c)),t(`execve(${r}) returned \u2014 handing back to the caller`,{level:"warn"})}catch(i){o=D(i),t(`execReplaceProcess: ${d(i)} \u2014 handing the error back to the caller`,{level:"warn"})}finally{if(e!==void 0)try{hy(e)}catch{}}return o}
export{vnr};
