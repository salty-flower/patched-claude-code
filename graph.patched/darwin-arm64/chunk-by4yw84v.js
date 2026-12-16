// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{We}from"./chunk-9wjmp5tb.js";import{t}from"./chunk-nr4akrds.js";import{Re}from"./chunk-3tyvygsn.js";function u(){let r=We(),e=new Map,o=0;return{emit(i,s){if(o===0){e.set(i,s);return}r.emit(i,s)},subscribe(i){o++;let s=[...e];e.clear();for(let[g,l]of s)i(g,l);let c=r.subscribe(i),n=!0;return()=>{if(n)n=!1,o--,c()}}}}var P0s=new Re(u),HYn="device-mcp-not-now";function ZRr(r){return(e,o)=>{t(`[remote-tools] ${e}: ${o}`),P0s.of(r).emit(e,o)}}
export{P0s,HYn,ZRr};
