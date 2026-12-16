// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{W}from"./chunk-085g9rp2.js";import{N}from"./chunk-jrabtc4a.js";import{cFe}from"./chunk-v1kyay09.js";import{G}from"./chunk-8fptgj7w.js";class r{stampMs=0;detachedSinceLastAttach=!1;reset(){this.stampMs=0,this.detachedSinceLastAttach=!1}}var s=new G(()=>new r);function a(){return s.of(N().host)}function L7i(e){let t=a();if(e===0){t.reset();return}if(t.detachedSinceLastAttach||t.stampMs===0)t.stampMs=e;t.detachedSinceLastAttach=!1}function F$o(){a().detachedSinceLastAttach=!0}function H7i(){return a().detachedSinceLastAttach}function _Je(){return a().stampMs}function $$o(e){return!1}async function l0r(){for(;;){let e=Date.now();if(!$$o(e))return;let{detachedSinceLastAttach:t,stampMs:o}=a(),c=t||o===0?500:o+500-e;await W(Math.max(25,c)+25)}}
export{L7i,F$o,H7i,_Je,$$o,l0r};
