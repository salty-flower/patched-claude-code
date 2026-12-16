// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Kc}from"./chunk-fq96j556.js";import{Gl}from"./chunk-9vf5ftvd.js";import{t}from"./chunk-nr4akrds.js";import{Gt}from"./chunk-zcwbv349.js";import{Qxn}from"./chunk-68hfvzgh.js";function oBl(o){if(Gt())return!1;if(Kc()!==void 0&&o.every((r)=>r.unattendedSafe))return!1;return!0}function GAt(o){return o.filter((r)=>!r.mcpErrorMetadata&&!r.statusOnly&&!r.startupFatal)}function zTn(o){let r=[],i=[];for(let n of o)(n.statusOnly?r:i).push(n);return{statusNotices:r,invalidEntries:i}}function VTn(o){for(let r of o)t(`Invalid setting skipped without dialog (automated session): ${Gl(Qxn(r.file))}: ${r.path}: ${r.message}`,{level:"error"})}
export{oBl,GAt,zTn,VTn};
