// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{n,x,u,ct}from"./chunk-pkcz3wzh.js";import{f}from"./chunk-m2j3hc35.js";var r=f(()=>ct([u({v:x(1),state:n()}),u({v:x(2),engine:x("bridge")})]));function kPl(e,o){if(e===void 0||e===null)return typeof o==="object"&&o!==null?"none":"unstated";let t=r().safeParse(e);if(!t.success)return"unreadable";if(t.data.v===2)return"bridge";switch(t.data.state){case"connected":case"requested":case"detached":return t.data.state;default:return"other_state"}}function nlt(e){return e==="none"||e==="bridge"||e==="this_helper"}
export{kPl,nlt};
