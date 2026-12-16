// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Ki,Lwt}from"./chunk-gh6cnytc.js";import{v}from"./chunk-942w3q9z.js";import{posix as t,win32 as o}from"path";function ddr(e,r){return e.replace(r?/^\/private\/var\//i:/^\/private\/var\//,"/var/").replace(r?/^\/private\/tmp(\/|$)/i:/^\/private\/tmp(\/|$)/,"/tmp$1")}function Vko(e){let r=e.normalize("NFC");if(v()!=="windows")return ddr(t.normalize(r),!0).split("/").map(Lwt).join("/");return o.normalize(r.replace(/^[\\/]{2}[?.][\\/](UNC[\\/])?/i,(n,i)=>i?"\\\\":"")).split("\\").map(Ki).join("\\")}
export{ddr,Vko};
