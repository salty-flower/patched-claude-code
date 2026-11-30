// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{T}from"./chunk-kn4g4q73.js";import{S0}from"./chunk-1ffn5c1j.js";import{E}from"./chunk-vp0h7dqq.js";function hc(t,e){let o=typeof e==="object"&&e!==null&&"action"in e?String(e.action):typeof e==="object"&&e!==null?Object.keys(e).slice(0,3).join(","):String(e);throw new T(`Artifact ${t}: no arm for ${o} (routing table and handler disagree)`,"Artifact action routing table and handler disagree")}var r=500,m5a=4000;function Q0(t,e=r){let o=Array.isArray(t)?t.slice(0,e):[],n=o.filter(E);return{rows:n,unreadable:o.length-n.length,pastCap:Array.isArray(t)?t.length-o.length:0}}function JX(t,e){return S0(typeof t==="string"?t:typeof t==="number"||typeof t==="boolean"?String(t):"",e)}
export{hc,m5a,Q0,JX};
