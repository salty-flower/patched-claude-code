// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{nt}from"./chunk-ztr9xbkh.js";import{i}from"./chunk-j9mjsar2.js";import{Oe}from"./chunk-0x0p1dj0.js";var e="claudecode/editResult",l="1";function Xji(t,o){return t===nt&&Oe(o)&&o[e]===l}async function Jji(t,o){if(t.isError===!0||o.subagentFrameResult===void 0)return t;try{if(await o.subagentFrameResultHolds?.()===!1)return t}catch(r){return i(r),t}return{...t,_meta:{...t._meta,[e]:o.subagentFrameResult}}}
export{Xji,Jji};
