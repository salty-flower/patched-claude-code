// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{n,H,u,ct}from"./chunk-sdc2yvh4.js";import{f}from"./chunk-m9cwgt3r.js";var r=f(()=>ct([u({v:H(1),state:n()}),u({v:H(2),engine:H("bridge")})]));function qIl(e,o){if(e===void 0||e===null)return typeof o==="object"&&o!==null?"none":"unstated";let t=r().safeParse(e);if(!t.success)return"unreadable";if(t.data.v===2)return"bridge";switch(t.data.state){case"connected":case"requested":case"detached":return t.data.state;default:return"other_state"}}function ylt(e){return e==="none"||e==="bridge"||e==="this_helper"}
export{qIl,ylt};
