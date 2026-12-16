// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Fe}from"./chunk-3wj71vzh.js";import{Eet,WR}from"./chunk-pgbkenz6.js";import{NMe}from"./chunk-aj0dhkt4.js";import{VKl}from"./chunk-fegefagv.js";import{hr}from"./chunk-fz8n8jaj.js";var UEt="\x1B]8;;",BEt="\x07";function IA(e,r,t){let n=r===void 0?void 0:hr(r),o=n===void 0||xna(e,n);if(!(o&&(t?.assumeSupport??!1)&&process.stdout.isTTY===!0&&(Eet()??!0)||(t?.supportsHyperlinks??WR()))){let i=t?.shownUrlStart??"",s=t?.mayWriteHyperlink??VKl(e)?`${UEt}${e}${BEt}${e}${UEt}${BEt}`:e;if(r!==void 0&&!o)return`${r}${i} (${s})`;return`${i}${s}`}let p=(((t?.themeName)?NMe(t.themeName):!1)?Fe.blue:Fe.blueBright)(r??e);return`${UEt}${e}${BEt}${p}${UEt}${BEt}`}function xna(e,r){return r===e||e===`http://${r}`||e===`https://${r}`}
export{UEt,BEt,IA,xna};
