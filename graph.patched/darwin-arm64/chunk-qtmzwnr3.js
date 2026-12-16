// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{_o}from"./chunk-fq96j556.js";import{Ys}from"./chunk-5yjcdzn6.js";import{Dml,f0i}from"./chunk-0ffy34k4.js";import{i}from"./chunk-9yd6jbks.js";import{Wtc}from"./chunk-9kekh9m1.js";import{v}from"./chunk-shk5kwby.js";async function mCi(r){let m=v([_o(),Ys()]).filter((t)=>t!==null);for(let t of m)try{let o=await Dml(r,t);if(o!==void 0){let e=await Wtc(t,o.gitRoot,r);if(typeof e==="string")f0i(e,o.gitRoot,o.canonicalRoot)}}catch(o){i(o)}}
export{mCi};
