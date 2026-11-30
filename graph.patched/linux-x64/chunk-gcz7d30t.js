// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{m}from"./chunk-za45hsjw.js";import{i}from"./chunk-tf0snzjn.js";var o3i={load:null};function XHl(a){let e=a.call;a.call=async(...n)=>{let r=Date.now(),l=await e.apply(a,n),[c,d]=n;try{let t=o3i.load?.()??null;if(t===null)return m("artifact_mcp_read_file_landing","no_loader"),l;let o=await t(a,c,d,l.data,r);return o===null?l:{...l,data:o}}catch(t){return m("artifact_mcp_read_file_landing","threw"),i(t),l}}}
export{o3i,XHl};
