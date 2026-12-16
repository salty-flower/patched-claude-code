// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{At}from"./chunk-raph4zjg.js";import{Kge}from"./chunk-t6we6crc.js";import{Po}from"./chunk-1rxept1v.js";import{E}from"./chunk-sqsdnyej.js";var s="/usr/sbin/ioreg",a=5000,m=/"IOPlatformUUID"\s*=\s*"([0-9A-Fa-f-]{8,})"/;async function i(){let{stdout:e,exitCode:r}=await At(s,["-rd1","-c","IOPlatformExpertDevice"],{timeout:a,cwd:"/",preserveOutputOnError:!1});if(r!==0)throw Error("ioreg gave no answer");let n=m.exec(e)?.[1];return n===void 0?null:Po(n.toLowerCase())}class t{key=void 0}var o=new t;function aqe(){if(E()!=="macos")return Promise.resolve(void 0);return o.key??=i().then((e)=>e??void 0,()=>{return}),o.key}async function LMe(e,r){let n=await r.machine();return n!==void 0&&e.machine!==void 0?n===e.machine:Kge(e.hostname)===Kge(r.hostname())}
export{aqe,LMe};
