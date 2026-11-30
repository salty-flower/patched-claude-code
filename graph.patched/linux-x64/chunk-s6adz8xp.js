// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Be}from"./chunk-qapb48jn.js";import{t}from"./chunk-625sh1p3.js";import{Fe}from"./chunk-qr777a8f.js";function u(){let r=Be(),e=new Map,o=0;return{emit(i,s){if(o===0){e.set(i,s);return}r.emit(i,s)},subscribe(i){o++;let s=[...e];e.clear();for(let[g,l]of s)i(g,l);let c=r.subscribe(i),n=!0;return()=>{if(n)n=!1,o--,c()}}}}var R3o=new Fe(u),SPn="device-mcp-not-now";function I5r(r){return(e,o)=>{t(`[remote-tools] ${e}: ${o}`),R3o.of(r).emit(e,o)}}
export{R3o,SPn,I5r};
