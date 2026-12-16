// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{G}from"./chunk-kznr7yj4.js";import{N}from"./chunk-fq96j556.js";import{AFe}from"./chunk-zcwbv349.js";import{j}from"./chunk-q3r3pmdc.js";class r{stampMs=0;detachedSinceLastAttach=!1;reset(){this.stampMs=0,this.detachedSinceLastAttach=!1}}var s=new j(()=>new r);function a(){return s.of(N().host)}function BJi(e){let t=a();if(e===0){t.reset();return}if(t.detachedSinceLastAttach||t.stampMs===0)t.stampMs=e;t.detachedSinceLastAttach=!1}function z$o(){a().detachedSinceLastAttach=!0}function WJi(){return a().detachedSinceLastAttach}function OJe(){return a().stampMs}function V$o(e){return!1}async function T0r(){for(;;){let e=Date.now();if(!V$o(e))return;let{detachedSinceLastAttach:t,stampMs:o}=a(),c=t||o===0?500:o+500-e;await G(Math.max(25,c)+25)}}
export{BJi,z$o,WJi,OJe,V$o,T0r};
