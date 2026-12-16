// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Ki,nbt}from"./chunk-3jmhpsgm.js";import{E}from"./chunk-sqsdnyej.js";import{posix as t,win32 as o}from"path";function Xcr(e,r){return e.replace(r?/^\/private\/var\//i:/^\/private\/var\//,"/var/").replace(r?/^\/private\/tmp(\/|$)/i:/^\/private\/tmp(\/|$)/,"/tmp$1")}function fEo(e){let r=e.normalize("NFC");if(E()!=="windows")return Xcr(t.normalize(r),!0).split("/").map(nbt).join("/");return o.normalize(r.replace(/^[\\/]{2}[?.][\\/](UNC[\\/])?/i,(n,i)=>i?"\\\\":"")).split("\\").map(Ki).join("\\")}
export{Xcr,fEo};
