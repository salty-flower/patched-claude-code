// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{L,d}from"./chunk-dw4qt6hy.js";import{t,dw}from"./chunk-6h7haswc.js";import{uUr}from"./chunk-7wqvk1t3.js";import{GT}from"./chunk-ngky4dnw.js";import{v}from"./chunk-942w3q9z.js";import{isAbsolute as a}from"path";function kBt(r,s,c,n){if(GT(),v()==="windows"||!a(r))return;let o,e;try{if(n)e=process.cwd(),dw(n);process.execve(r,s,uUr(c)),t(`execve(${r}) returned \u2014 handing back to the caller`,{level:"warn"})}catch(i){o=L(i),t(`execReplaceProcess: ${d(i)} \u2014 handing the error back to the caller`,{level:"warn"})}finally{if(e!==void 0)try{dw(e)}catch{}}return o}
export{kBt};
