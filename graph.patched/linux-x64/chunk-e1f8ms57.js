// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{mm}from"./chunk-kpsx6rkm.js";import{Yt}from"./chunk-6bm6jz2w.js";import{t}from"./chunk-625sh1p3.js";import{pl}from"./chunk-ep78artf.js";import{Asn}from"./chunk-dhztvgez.js";function eBa(o){if(Yt())return!1;if(mm()!==void 0&&o.every((r)=>r.unattendedSafe))return!1;return!0}function Xst(o){return o.filter((r)=>!r.mcpErrorMetadata&&!r.statusOnly&&!r.startupFatal)}function lnn(o){let r=[],i=[];for(let n of o)(n.statusOnly?r:i).push(n);return{statusNotices:r,invalidEntries:i}}function dnn(o){for(let r of o)t(`Invalid setting skipped without dialog (automated session): ${pl(Asn(r.file))}: ${r.path}: ${r.message}`,{level:"error"})}
export{eBa,Xst,lnn,dnn};
