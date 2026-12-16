// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{T}from"./chunk-gxs6n6hw.js";import{EU}from"./chunk-3efy7t75.js";import{b}from"./chunk-qyjf3j8y.js";function kp(t,e){let o=typeof e==="object"&&e!==null&&"action"in e?String(e.action):typeof e==="object"&&e!==null?Object.keys(e).slice(0,3).join(","):String(e);throw new T(`Artifact ${t}: no arm for ${o} (routing table and handler disagree)`,"Artifact action routing table and handler disagree")}var r=500,O9l=4000;function h4(t,e=r){let o=Array.isArray(t)?t.slice(0,e):[],n=o.filter(b);return{rows:n,unreadable:o.length-n.length,pastCap:Array.isArray(t)?t.length-o.length:0}}function ste(t,e){return EU(typeof t==="string"?t:typeof t==="number"||typeof t==="boolean"?String(t):"",e)}
export{kp,O9l,h4,ste};
