// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{kfe,Syn}from"./chunk-3xr5683t.js";var a=1024,s=["unavailable","refused","flagged"],t=new Map,d=new Map;function yHt(e,n){return e!==void 0&&s.indexOf(e.review)>s.indexOf(n.review)?e:n}function SHt(e,n){if(n.warning===void 0)return;let r=yHt(t.get(e),n);t.delete(e),t.set(e,r);let i=[...t].filter(([,o])=>o.review==="unavailable");for(let[o]of i.slice(0,-a))t.delete(o)}function Fdi(e){return e==="unavailable"||e==="refused"?e:"flagged"}function gAd(e){let n=t.get(e);return n&&Fdi(n.review)}function _Ad(e,n){let r=Fdi(n),i={unavailable:`Note: The ${Syn} was unavailable for`,refused:`${kfe}: Nothing reviewed`,flagged:`${kfe}: auto mode blocked`}[r];SHt(e,{review:r,warning:`${i} an earlier report of this subagent, which was not delivered. Review the subagent's actions carefully before acting on this one.`})}function HWe(e){return t.get(e)}function JNn(e){let n=t.get(e);return t.delete(e),d.get(e)?.(),d.delete(e),n}function yAd(e,n){d.set(e,n)}function tan(e,n){let r=e?.warning;if(r===void 0||n.startsWith(r))return n;return n===""?r:`${r}

${n}`}
export{yHt,SHt,Fdi,gAd,_Ad,HWe,JNn,yAd,tan};
