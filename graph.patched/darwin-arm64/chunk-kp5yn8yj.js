// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Be}from"./chunk-h5r42mbr.js";import{t}from"./chunk-7f9wwz2z.js";import{Fe}from"./chunk-515c3dzf.js";function u(){let r=Be(),e=new Map,o=0;return{emit(i,s){if(o===0){e.set(i,s);return}r.emit(i,s)},subscribe(i){o++;let s=[...e];e.clear();for(let[g,l]of s)i(g,l);let c=r.subscribe(i),n=!0;return()=>{if(n)n=!1,o--,c()}}}}var N9r=new Fe(u),KOn="device-mcp-not-now";function A5o(r){return(e,o)=>{t(`[remote-tools] ${e}: ${o}`),N9r.of(r).emit(e,o)}}
export{N9r,KOn,A5o};
