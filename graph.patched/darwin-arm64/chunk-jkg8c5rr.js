// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{k}from"./chunk-gxs6n6hw.js";import{Fue}from"./chunk-8j7bv9nj.js";import{G}from"./chunk-kznr7yj4.js";import{E}from"./chunk-sqsdnyej.js";import{access as i,constants as n}from"fs/promises";import{homedir as m}from"os";import{join as s}from"path";async function F1o(e=0){let o;try{if(E()!=="macos"||Fue(process.execPath)===void 0)return;return o=G(e),await i(s(m(),"Documents"),n.R_OK),"ok"}catch(t){let r=k(t);return r==="EPERM"?"ok":r==="ENOENT"?"folder_missing":"other"}finally{await o}}
export{F1o};
