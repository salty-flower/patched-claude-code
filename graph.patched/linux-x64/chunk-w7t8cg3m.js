// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{vt}from"./chunk-276453m4.js";import{Nge}from"./chunk-smzj63t6.js";import{Mo}from"./chunk-bywrg6gn.js";import{v}from"./chunk-942w3q9z.js";var s="/usr/sbin/ioreg",a=5000,m=/"IOPlatformUUID"\s*=\s*"([0-9A-Fa-f-]{8,})"/;async function i(){let{stdout:e,exitCode:r}=await vt(s,["-rd1","-c","IOPlatformExpertDevice"],{timeout:a,cwd:"/",preserveOutputOnError:!1});if(r!==0)throw Error("ioreg gave no answer");let n=m.exec(e)?.[1];return n===void 0?null:Mo(n.toLowerCase())}class t{key=void 0}var o=new t;function X6e(){if(v()!=="macos")return Promise.resolve(void 0);return o.key??=i().then((e)=>e??void 0,()=>{return}),o.key}async function bLe(e,r){let n=await r.machine();return n!==void 0&&e.machine!==void 0?n===e.machine:Nge(e.hostname)===Nge(r.hostname())}
export{X6e,bLe};
