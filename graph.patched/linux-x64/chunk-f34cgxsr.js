// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{k}from"./chunk-dw4qt6hy.js";import{vue}from"./chunk-jp2vspmm.js";import{W}from"./chunk-085g9rp2.js";import{v}from"./chunk-942w3q9z.js";import{access as i,constants as n}from"fs/promises";import{homedir as m}from"os";import{join as s}from"path";async function kFo(e=0){let o;try{if(v()!=="macos"||vue(process.execPath)===void 0)return;return o=W(e),await i(s(m(),"Documents"),n.R_OK),"ok"}catch(t){let r=k(t);return r==="EPERM"?"ok":r==="ENOENT"?"folder_missing":"other"}finally{await o}}
export{kFo};
