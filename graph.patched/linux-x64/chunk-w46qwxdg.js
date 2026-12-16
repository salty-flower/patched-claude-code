// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{N}from"./chunk-jrabtc4a.js";import{oe}from"./chunk-s91452mx.js";import{vEd}from"./chunk-bdv2j0gp.js";import{G}from"./chunk-8fptgj7w.js";var n=4096,r=1024,i=new G(()=>new o);function GG(){return i.of(N().host)}function nma(e,t){if(!e||!t)return;try{return btoa(`${e}:${t}`)}catch{return}}function s(){return vEd()!==void 0}class o{seen=new Set;off=!1;incomplete=!1;overflowNotice=null;record(e){if(this.recordingOff())return;if(typeof e!=="string"||e==="")return;let t=oe(e,r);if(this.seen.has(t))return;if(this.seen.size>=n){this.incomplete=!0,this.overflowNotice??=!0;return}this.seen.add(t)}recordingOff(){if(!this.off&&s())this.off=!0,this.seen.clear(),this.incomplete=!1,this.overflowNotice=null;return this.off}takeOverflowNotice(){if(this.overflowNotice===!0)return this.overflowNotice=!1,!0;return!1}snapshot(){return this.recordingOff(),{atoms:[...this.seen],complete:!this.incomplete}}}
export{GG,nma};
