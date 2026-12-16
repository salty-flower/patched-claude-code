// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{M,d}from"./chunk-gxs6n6hw.js";import{t,pw}from"./chunk-nr4akrds.js";import{AUr}from"./chunk-4ct8t6nq.js";import{iC}from"./chunk-23nsqqmc.js";import{E}from"./chunk-sqsdnyej.js";import{isAbsolute as a}from"path";function KUt(r,s,c,n){if(iC(),E()==="windows"||!a(r))return;let o,e;try{if(n)e=process.cwd(),pw(n);process.execve(r,s,AUr(c)),t(`execve(${r}) returned \u2014 handing back to the caller`,{level:"warn"})}catch(i){o=M(i),t(`execReplaceProcess: ${d(i)} \u2014 handing the error back to the caller`,{level:"warn"})}finally{if(e!==void 0)try{pw(e)}catch{}}return o}
export{KUt};
