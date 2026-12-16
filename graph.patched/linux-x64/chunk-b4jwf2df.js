// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{A}from"./chunk-dw4qt6hy.js";import{bB}from"./chunk-tppzf85d.js";import{b}from"./chunk-rrfbwyvc.js";function wp(t,e){let o=typeof e==="object"&&e!==null&&"action"in e?String(e.action):typeof e==="object"&&e!==null?Object.keys(e).slice(0,3).join(","):String(e);throw new A(`Artifact ${t}: no arm for ${o} (routing table and handler disagree)`,"Artifact action routing table and handler disagree")}var r=500,A5l=4000;function s4(t,e=r){let o=Array.isArray(t)?t.slice(0,e):[],n=o.filter(b);return{rows:n,unreadable:o.length-n.length,pastCap:Array.isArray(t)?t.length-o.length:0}}function Xee(t,e){return bB(typeof t==="string"?t:typeof t==="number"||typeof t==="boolean"?String(t):"",e)}
export{wp,A5l,s4,Xee};
