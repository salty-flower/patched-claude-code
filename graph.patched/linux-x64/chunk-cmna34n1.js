// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{r,P,u,dt}from"./chunk-j7rrrdnv.js";import{p}from"./chunk-qrtx2q6a.js";var o=p(()=>dt([u({v:P(1),state:r()}),u({v:P(2),engine:P("bridge")})]));function JIa(e,n){if(e===void 0||e===null)return typeof n==="object"&&n!==null?"none":"unstated";let t=o().safeParse(e);if(!t.success)return"unreadable";if(t.data.v===2)return"bridge";switch(t.data.state){case"connected":case"requested":case"detached":return t.data.state;default:return"other_state"}}function U3e(e){return e==="none"||e==="bridge"||e==="this_helper"}
export{JIa,U3e};
