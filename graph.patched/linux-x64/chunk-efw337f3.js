// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Mu}from"./chunk-jrabtc4a.js";import{Wl}from"./chunk-s91452mx.js";import{t}from"./chunk-6h7haswc.js";import{Gt}from"./chunk-v1kyay09.js";import{EPn}from"./chunk-aqze50jg.js";function I$l(o){if(Gt())return!1;if(Mu()!==void 0&&o.every((r)=>r.unattendedSafe))return!1;return!0}function vEt(o){return o.filter((r)=>!r.mcpErrorMetadata&&!r.statusOnly&&!r.startupFatal)}function mAn(o){let r=[],i=[];for(let n of o)(n.statusOnly?r:i).push(n);return{statusNotices:r,invalidEntries:i}}function hAn(o){for(let r of o)t(`Invalid setting skipped without dialog (automated session): ${Wl(EPn(r.file))}: ${r.path}: ${r.message}`,{level:"error"})}
export{I$l,vEt,mAn,hAn};
