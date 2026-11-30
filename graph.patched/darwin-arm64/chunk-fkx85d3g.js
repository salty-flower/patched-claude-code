// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{o,O,u,dt}from"./chunk-e8dbbm3k.js";import{p}from"./chunk-9d17dr18.js";var r=p(()=>dt([u({v:O(1),state:o()}),u({v:O(2),engine:O("bridge")})]));function WHa(e,n){if(e===void 0||e===null)return typeof n==="object"&&n!==null?"none":"unstated";let t=r().safeParse(e);if(!t.success)return"unreadable";if(t.data.v===2)return"bridge";switch(t.data.state){case"connected":case"requested":case"detached":return t.data.state;default:return"other_state"}}function e9e(e){return e==="none"||e==="bridge"||e==="this_helper"}
export{WHa,e9e};
