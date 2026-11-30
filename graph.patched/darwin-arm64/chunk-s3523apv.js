// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{qe}from"./chunk-0sar3p2s.js";import{iJo}from"./chunk-8dqdnacq.js";function QLe({newState:e,oldState:t},n,s,p){if(iJo({newState:e,oldState:t},n,void 0,s,p),e.expandedView!==t.expandedView){let a=e.expandedView==="tasks";qe((o)=>{if(o.showExpandedTodos===a)return o;return{...o,showExpandedTodos:a}},s)}}
export{QLe};
