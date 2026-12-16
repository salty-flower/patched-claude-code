// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Fe}from"./chunk-1vd5sbwa.js";import{uet,NR}from"./chunk-h3pw5vwr.js";import{vLe}from"./chunk-50ds8t8m.js";import{Eql}from"./chunk-rgvs469w.js";import{hr}from"./chunk-s0bvvp55.js";var wvt="\x1B]8;;",bvt="\x07";function OE(e,r,t){let n=r===void 0?void 0:hr(r),o=n===void 0||jea(e,n);if(!(o&&(t?.assumeSupport??!1)&&process.stdout.isTTY===!0&&(uet()??!0)||(t?.supportsHyperlinks??NR()))){let i=t?.shownUrlStart??"",s=t?.mayWriteHyperlink??Eql(e)?`${wvt}${e}${bvt}${e}${wvt}${bvt}`:e;if(r!==void 0&&!o)return`${r}${i} (${s})`;return`${i}${s}`}let p=(((t?.themeName)?vLe(t.themeName):!1)?Fe.blue:Fe.blueBright)(r??e);return`${wvt}${e}${bvt}${p}${wvt}${bvt}`}function jea(e,r){return r===e||e===`http://${r}`||e===`https://${r}`}
export{wvt,bvt,OE,jea};
