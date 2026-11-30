// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Fr,ge,Fn}from"./chunk-bhankhfx.js";import{c3r,Mwt}from"./chunk-t2dc0fpd.js";import{w,ZEn,sv}from"./chunk-0sar3p2s.js";import{s}from"./chunk-e49737k9.js";import{NT}from"./chunk-bvxf13mq.js";import{fWt}from"./chunk-nd6nhkhe.js";import{homedir as o}from"os";function n(t){let r=Fr(),e=ZEn(t);return!Mwt(r,o())&&Mwt(r,t)&&(e===null||Mwt(e.root,r))}function i(t){return[NT(t),ZEn(t)?.root].find((r)=>!!r&&r!==t)}function Sdd(t,r=!0){if(s.CLAUDE_CODE_SANDBOXED||!w("bot_protected_tengu_slate_orchard",!0))return;if(!r)return{path:t};let e=c3r(t)??t;return fWt(t).verdict!=="untrusted"||sv(e)||n(e)?void 0:{path:e,repository:i(e)}}function ols(t,r=!0){return ge()||Fn()?void 0:Sdd(t,r)}
export{Sdd,ols};
