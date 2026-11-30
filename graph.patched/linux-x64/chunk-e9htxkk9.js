// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{qe}from"./chunk-6bm6jz2w.js";import{lXr}from"./chunk-q2pvrt5p.js";function B0e({newState:e,oldState:t},n,s,p){if(lXr({newState:e,oldState:t},n,void 0,s,p),e.expandedView!==t.expandedView){let a=e.expandedView==="tasks";qe((o)=>{if(o.showExpandedTodos===a)return o;return{...o,showExpandedTodos:a}},s)}}
export{B0e};
