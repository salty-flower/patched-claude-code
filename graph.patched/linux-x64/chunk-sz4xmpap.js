// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{N}from"./chunk-kpsx6rkm.js";import{G}from"./chunk-knv8t9y0.js";import{HAe}from"./chunk-6bm6jz2w.js";import{j}from"./chunk-0e40zycy.js";class r{stampMs=0;detachedSinceLastAttach=!1;reset(){this.stampMs=0,this.detachedSinceLastAttach=!1}}var s=new j(()=>new r);function a(){return s.of(N().host)}function lsi(e){let t=a();if(e===0){t.reset();return}if(t.detachedSinceLastAttach||t.stampMs===0)t.stampMs=e;t.detachedSinceLastAttach=!1}function Rlr(){a().detachedSinceLastAttach=!0}function dsi(){return a().detachedSinceLastAttach}function _Ge(){return a().stampMs}function xlr(e){return!1}async function eJr(){for(;;){let e=Date.now();if(!xlr(e))return;let{detachedSinceLastAttach:t,stampMs:o}=a(),c=t||o===0?500:o+500-e;await G(Math.max(25,c)+25)}}
export{lsi,Rlr,dsi,_Ge,xlr,eJr};
