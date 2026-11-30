// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Re}from"./chunk-3d163xan.js";import{I8e,iT,xqa}from"./chunk-wmwsmb0g.js";import{GEe}from"./chunk-aerdqn17.js";import{qo}from"./chunk-3nd5efcd.js";var kDn="\x1B]8;;",EDn="\x07";function sT(e,r,t){let n=r===void 0?void 0:qo(r),o=n===void 0||Zci(e,n);if(!(o&&(t?.assumeSupport??!1)&&process.stdout.isTTY===!0&&(I8e()??!0)||(t?.supportsHyperlinks??iT()))){let i=t?.shownUrlStart??"",s=t?.mayWriteHyperlink??xqa(e)?`${kDn}${e}${EDn}${e}${kDn}${EDn}`:e;if(r!==void 0&&!o)return`${r}${i} (${s})`;return`${i}${s}`}let p=(((t?.themeName)?GEe(t.themeName):!1)?Re.blue:Re.blueBright)(r??e);return`${kDn}${e}${EDn}${p}${kDn}${EDn}`}function Zci(e,r){return r===e||e===`http://${r}`||e===`https://${r}`}
export{kDn,EDn,sT,Zci};
