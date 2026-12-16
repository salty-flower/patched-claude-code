// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{S8n,OG}from"./chunk-a47n0g33.js";import{pr,pe,Wn}from"./chunk-jrabtc4a.js";import{S,mVn,Ky}from"./chunk-v1kyay09.js";import{r}from"./chunk-yqe5b9pc.js";import{iR}from"./chunk-qzxj00db.js";import{k1t}from"./chunk-e59q8jqw.js";import{homedir as n}from"os";function i(t){let e=pr(),o=mVn(t);return!OG(e,n())&&OG(e,t)&&(o===null||OG(o.root,e))}function d(t){return[iR(t),mVn(t)?.root].find((e)=>!!e&&e!==t)}function Dgc(t,e=!0){if(r.CLAUDE_CODE_SANDBOXED||!S("bot_protected_tengu_slate_orchard",!0))return;if(!e)return{path:t};let o=S8n(t)??t;return k1t(t).verdict!=="untrusted"||Ky(o)||i(o)?void 0:{path:o,repository:d(o)}}function C5s(t,e=!0){return pe()||Wn()&&!S("tengu_snuggly_crescent",!0)?void 0:Dgc(t,e)}
export{Dgc,C5s};
