// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Re}from"./chunk-bpxxqpby.js";import{S8e,iT,KVa}from"./chunk-a8xd0qks.js";import{OEe}from"./chunk-vthzt6vx.js";import{Vr}from"./chunk-k8atdt03.js";var tLn="\x1B]8;;",nLn="\x07";function sT(e,r,t){let n=r===void 0?void 0:Vr(r),o=n===void 0||cci(e,n);if(!(o&&(t?.assumeSupport??!1)&&process.stdout.isTTY===!0&&(S8e()??!0)||(t?.supportsHyperlinks??iT()))){let i=t?.shownUrlStart??"",s=t?.mayWriteHyperlink??KVa(e)?`${tLn}${e}${nLn}${e}${tLn}${nLn}`:e;if(r!==void 0&&!o)return`${r}${i} (${s})`;return`${i}${s}`}let p=(((t?.themeName)?OEe(t.themeName):!1)?Re.blue:Re.blueBright)(r??e);return`${tLn}${e}${nLn}${p}${tLn}${nLn}`}function cci(e,r){return r===e||e===`http://${r}`||e===`https://${r}`}
export{tLn,nLn,sT,cci};
