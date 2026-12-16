// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{nt}from"./chunk-w32zmm28.js";import{i}from"./chunk-9yd6jbks.js";import{xe}from"./chunk-6wy1rb4n.js";var e="claudecode/editResult",l="1";function sGi(t,o){return t===nt&&xe(o)&&o[e]===l}async function iGi(t,o){if(t.isError===!0||o.subagentFrameResult===void 0)return t;try{if(await o.subagentFrameResultHolds?.()===!1)return t}catch(r){return i(r),t}return{...t,_meta:{...t._meta,[e]:o.subagentFrameResult}}}
export{sGi,iGi};
