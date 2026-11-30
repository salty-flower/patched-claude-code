// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{st}from"./chunk-qznjcrwt.js";import{i}from"./chunk-tf0snzjn.js";import{Pe}from"./chunk-42ndaqnr.js";var e="claudecode/editResult",l="1";function T8s(o,t){return o===st&&Pe(t)&&t[e]===l}async function A8s(o,t){if(o.isError===!0||t.subagentFrameResult===void 0)return o;try{if(await t.subagentFrameResultHolds?.()===!1)return o}catch(r){return i(r),o}return{...o,_meta:{...o._meta,[e]:t.subagentFrameResult}}}
export{T8s,A8s};
