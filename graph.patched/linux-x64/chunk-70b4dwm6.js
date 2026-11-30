// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{GVt}from"./chunk-p00s56f6.js";import{t}from"./chunk-625sh1p3.js";import{Ck,Kl}from"./chunk-2wvh61a7.js";import{a7t}from"./chunk-1m3s6b8x.js";import{_u}from"./chunk-j12q2fys.js";import{readFile as c}from"fs/promises";function Uwi(r){let e=GVt(),o=e?.serves?.(r)?e.answers:void 0;return o&&((n,i)=>o(new Request(n,i)))}async function vao(r,e){let o=await Bwi(r);return e&&o.tls?{...o,tls:_u(o.tls,"ca")}:o}async function Bwi(r){if(GVt()?.serves?.(r))return{...Kl({url:r}),proxy:!1,redirect:"error"};if(!Ck()){let e=a7t();if(e.HTTPS_PROXY&&URL.parse(r)?.protocol==="https:"){let o={url:e.HTTPS_PROXY,noProxy:e.NO_PROXY},n=Kl({url:r,fallbackProxy:o});if(n.proxy===void 0||!e.SSL_CERT_FILE)return n;let i;try{i=await c(e.SSL_CERT_FILE,"utf8")}catch(s){t(`MCP agent-proxy fallback: failed to read CA bundle: ${s instanceof Error?s.message:String(s)}`,{level:"warn"})}return Kl({url:r,fallbackProxy:{...o,ca:i}})}}return Kl({url:r})}
export{Uwi,vao,Bwi};
