// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{vKt}from"./chunk-tm0r71pt.js";import{t}from"./chunk-7f9wwz2z.js";import{Rk,Kl}from"./chunk-cz3pknwd.js";import{D7t}from"./chunk-1zacbvba.js";import{yu}from"./chunk-dm3dncrs.js";import{readFile as c}from"fs/promises";function Hki(r){let e=vKt(),o=e?.serves?.(r)?e.answers:void 0;return o&&((n,i)=>o(new Request(n,i)))}async function Olr(r,e){let o=await Dki(r);return e&&o.tls?{...o,tls:yu(o.tls,"ca")}:o}async function Dki(r){if(vKt()?.serves?.(r))return{...Kl({url:r}),proxy:!1,redirect:"error"};if(!Rk()){let e=D7t();if(e.HTTPS_PROXY&&URL.parse(r)?.protocol==="https:"){let o={url:e.HTTPS_PROXY,noProxy:e.NO_PROXY},n=Kl({url:r,fallbackProxy:o});if(n.proxy===void 0||!e.SSL_CERT_FILE)return n;let i;try{i=await c(e.SSL_CERT_FILE,"utf8")}catch(s){t(`MCP agent-proxy fallback: failed to read CA bundle: ${s instanceof Error?s.message:String(s)}`,{level:"warn"})}return Kl({url:r,fallbackProxy:{...o,ca:i}})}}return Kl({url:r})}
export{Hki,Olr,Dki};
