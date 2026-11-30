// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Pp}from"./chunk-bhankhfx.js";import{Yt}from"./chunk-0sar3p2s.js";import{t}from"./chunk-7f9wwz2z.js";import{pl}from"./chunk-rtrpjy8e.js";import{Vsn}from"./chunk-8qsekven.js";function YBa(o){if(Yt())return!1;if(Pp()!==void 0&&o.every((r)=>r.unattendedSafe))return!1;return!0}function hit(o){return o.filter((r)=>!r.mcpErrorMetadata&&!r.statusOnly&&!r.startupFatal)}function Pnn(o){let r=[],i=[];for(let n of o)(n.statusOnly?r:i).push(n);return{statusNotices:r,invalidEntries:i}}function Inn(o){for(let r of o)t(`Invalid setting skipped without dialog (automated session): ${pl(Vsn(r.file))}: ${r.path}: ${r.message}`,{level:"error"})}
export{YBa,hit,Pnn,Inn};
