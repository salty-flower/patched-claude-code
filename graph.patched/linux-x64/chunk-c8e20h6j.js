// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{je}from"./chunk-e54b0xqx.js";import{t}from"./chunk-6h7haswc.js";import{Re}from"./chunk-zc52keft.js";function u(){let r=je(),e=new Map,o=0;return{emit(i,s){if(o===0){e.set(i,s);return}r.emit(i,s)},subscribe(i){o++;let s=[...e];e.clear();for(let[g,l]of s)i(g,l);let c=r.subscribe(i),n=!0;return()=>{if(n)n=!1,o--,c()}}}}var t0s=new Re(u),B9n="device-mcp-not-now";function UCr(r){return(e,o)=>{t(`[remote-tools] ${e}: ${o}`),t0s.of(r).emit(e,o)}}
export{t0s,B9n,UCr};
