// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{pa}from"./chunk-46gfqyds.js";import{Ajo}from"./chunk-xv20h9sv.js";import{J7l}from"./chunk-8ezg1sd8.js";import{Q0}from"./chunk-26vfh9c9.js";import{Zn}from"./chunk-42yjn2ks.js";var t="(value set by your organization)";function SUt(r,e){if(e!=="managed")return r;return{...r,url:J7l(r.url)??t,...r.headers&&{headers:Zn(r.headers,()=>t)}}}function Rnn(r){return r==="cached"?"pending":r}function UXr(r){return r.map((e)=>{let o;if(e.config.type==="sse"||e.config.type==="http")o=SUt({type:e.config.type,url:e.config.url,headers:e.config.headers},e.config.scope);else if(e.config.type==="claudeai-proxy")o={type:"claudeai-proxy",url:e.config.url,id:e.config.id};else if(e.config.type==="stdio"||e.config.type===void 0)o={type:"stdio",command:e.config.command,args:e.config.args};return{name:e.name,status:Rnn(e.type),config:o,scope:e.config.scope,source:Q0(e.name,e.config),serverInfo:pa(e)?e.serverInfo:void 0,error:e.type==="failed"?e.error:void 0,error_code:Ajo(e)}})}
export{SUt,Rnn,UXr};
