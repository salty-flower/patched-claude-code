// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Ye}from"./chunk-v1kyay09.js";import{qDr}from"./chunk-mckmkg7w.js";function yVe({newState:e,oldState:t},n,s,p){if(qDr({newState:e,oldState:t},n,void 0,s,p),e.expandedView!==t.expandedView){let a=e.expandedView==="tasks";Ye((o)=>{if(o.showExpandedTodos===a)return o;return{...o,showExpandedTodos:a}},s)}}
export{yVe};
