// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{N}from"./chunk-bhankhfx.js";import{G}from"./chunk-55jjwvba.js";import{XCe}from"./chunk-0sar3p2s.js";import{W}from"./chunk-acvdgrxm.js";class r{stampMs=0;detachedSinceLastAttach=!1;reset(){this.stampMs=0,this.detachedSinceLastAttach=!1}}var s=new W(()=>new r);function a(){return s.of(N().host)}function Hii(e){let t=a();if(e===0){t.reset();return}if(t.detachedSinceLastAttach||t.stampMs===0)t.stampMs=e;t.detachedSinceLastAttach=!1}function ydo(){a().detachedSinceLastAttach=!0}function Dii(){return a().detachedSinceLastAttach}function O2e(){return a().stampMs}function Sdo(e){return!1}async function eQo(){for(;;){let e=Date.now();if(!Sdo(e))return;let{detachedSinceLastAttach:t,stampMs:o}=a(),c=t||o===0?500:o+500-e;await G(Math.max(25,c)+25)}}
export{Hii,ydo,Dii,O2e,Sdo,eQo};
