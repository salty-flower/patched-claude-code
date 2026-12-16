// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{ufe,B_n}from"./chunk-wgyfc7jj.js";var a=1024,s=["unavailable","refused","flagged"],t=new Map,d=new Map;function zRt(e,n){return e!==void 0&&s.indexOf(e.review)>s.indexOf(n.review)?e:n}function KRt(e,n){if(n.warning===void 0)return;let r=zRt(t.get(e),n);t.delete(e),t.set(e,r);let i=[...t].filter(([,o])=>o.review==="unavailable");for(let[o]of i.slice(0,-a))t.delete(o)}function Iai(e){return e==="unavailable"||e==="refused"?e:"flagged"}function iwd(e){let n=t.get(e);return n&&Iai(n.review)}function awd(e,n){let r=Iai(n),i={unavailable:`Note: The ${B_n} was unavailable for`,refused:`${ufe}: Nothing reviewed`,flagged:`${ufe}: auto mode blocked`}[r];KRt(e,{review:r,warning:`${i} an earlier report of this subagent, which was not delivered. Review the subagent's actions carefully before acting on this one.`})}function fje(e){return t.get(e)}function tNn(e){let n=t.get(e);return t.delete(e),d.get(e)?.(),d.delete(e),n}function lwd(e,n){d.set(e,n)}function hin(e,n){let r=e?.warning;if(r===void 0||n.startsWith(r))return n;return n===""?r:`${r}

${n}`}
export{zRt,KRt,Iai,iwd,awd,fje,tNn,lwd,hin};
