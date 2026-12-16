// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{a7n,N2}from"./chunk-gjwxd6ta.js";import{pr,pe,jn}from"./chunk-fq96j556.js";import{S,e3n,Yy}from"./chunk-zcwbv349.js";import{r}from"./chunk-3sgya0kt.js";import{cR}from"./chunk-whq6dad7.js";import{KBt}from"./chunk-nfbhexxj.js";import{homedir as n}from"os";function i(t){let e=pr(),o=e3n(t);return!N2(e,n())&&N2(e,t)&&(o===null||N2(o.root,e))}function d(t){return[cR(t),e3n(t)?.root].find((e)=>!!e&&e!==t)}function TSc(t,e=!0){if(r.CLAUDE_CODE_SANDBOXED||!S("bot_protected_tengu_slate_orchard",!0))return;if(!e)return{path:t};let o=a7n(t)??t;return KBt(t).verdict!=="untrusted"||Yy(o)||i(o)?void 0:{path:o,repository:d(o)}}function w9s(t,e=!0){return pe()||jn()&&!S("tengu_snuggly_crescent",!0)?void 0:TSc(t,e)}
export{TSc,w9s};
