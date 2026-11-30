// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{pa}from"./chunk-zap51za2.js";import{Mjr}from"./chunk-2zpkqm46.js";import{cQl}from"./chunk-xvvmaj66.js";import{ZL}from"./chunk-12bm84bm.js";import{Zn}from"./chunk-nxrddss4.js";var t="(value set by your organization)";function GUt(r,e){if(e!=="managed")return r;return{...r,url:cQl(r.url)??t,...r.headers&&{headers:Zn(r.headers,()=>t)}}}function Ynn(r){return r==="cached"?"pending":r}function NJo(r){return r.map((e)=>{let o;if(e.config.type==="sse"||e.config.type==="http")o=GUt({type:e.config.type,url:e.config.url,headers:e.config.headers},e.config.scope);else if(e.config.type==="claudeai-proxy")o={type:"claudeai-proxy",url:e.config.url,id:e.config.id};else if(e.config.type==="stdio"||e.config.type===void 0)o={type:"stdio",command:e.config.command,args:e.config.args};return{name:e.name,status:Ynn(e.type),config:o,scope:e.config.scope,source:ZL(e.name,e.config),serverInfo:pa(e)?e.serverInfo:void 0,error:e.type==="failed"?e.error:void 0,error_code:Mjr(e)}})}
export{GUt,Ynn,NJo};
