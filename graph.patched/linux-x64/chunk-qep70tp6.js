// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Fo,ge,Fn}from"./chunk-kpsx6rkm.js";import{t6o,pwt}from"./chunk-1pzcrk77.js";import{w,TEn,ov}from"./chunk-6bm6jz2w.js";import{s}from"./chunk-xc5r471z.js";import{HT}from"./chunk-xygbzv11.js";import{j1t}from"./chunk-wqz6vda6.js";import{homedir as o}from"os";function n(t){let r=Fo(),e=TEn(t);return!pwt(r,o())&&pwt(r,t)&&(e===null||pwt(e.root,r))}function i(t){return[HT(t),TEn(t)?.root].find((r)=>!!r&&r!==t)}function dad(t,r=!0){if(s.CLAUDE_CODE_SANDBOXED||!w("bot_protected_tengu_slate_orchard",!0))return;if(!r)return{path:t};let e=t6o(t)??t;return j1t(t).verdict!=="untrusted"||ov(e)||n(e)?void 0:{path:e,repository:i(e)}}function Yis(t,r=!0){return ge()||Fn()?void 0:dad(t,r)}
export{dad,Yis};
