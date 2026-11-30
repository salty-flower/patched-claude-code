// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{st}from"./chunk-hkd4rjdd.js";import{i}from"./chunk-8k72f2yb.js";import{Oe}from"./chunk-namydd0b.js";var e="claudecode/editResult",l="1";function g7s(o,t){return o===st&&Oe(t)&&t[e]===l}async function _7s(o,t){if(o.isError===!0||t.subagentFrameResult===void 0)return o;try{if(await t.subagentFrameResultHolds?.()===!1)return o}catch(r){return i(r),o}return{...o,_meta:{...o._meta,[e]:t.subagentFrameResult}}}
export{g7s,_7s};
