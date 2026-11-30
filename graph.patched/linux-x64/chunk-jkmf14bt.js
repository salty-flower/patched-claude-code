// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{T}from"./chunk-8wjf2a0h.js";import{_H}from"./chunk-g6a069km.js";import{E}from"./chunk-jy8bh45d.js";function pc(t,e){let o=typeof e==="object"&&e!==null&&"action"in e?String(e.action):typeof e==="object"&&e!==null?Object.keys(e).slice(0,3).join(","):String(e);throw new T(`Artifact ${t}: no arm for ${o} (routing table and handler disagree)`,"Artifact action routing table and handler disagree")}var r=500,B6a=4000;function XH(t,e=r){let o=Array.isArray(t)?t.slice(0,e):[],n=o.filter(E);return{rows:n,unreadable:o.length-n.length,pastCap:Array.isArray(t)?t.length-o.length:0}}function UX(t,e){return _H(typeof t==="string"?t:typeof t==="number"||typeof t==="boolean"?String(t):"",e)}
export{pc,B6a,XH,UX};
