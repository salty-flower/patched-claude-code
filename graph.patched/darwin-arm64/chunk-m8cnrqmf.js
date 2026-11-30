// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{re}from"./chunk-j80pkvtw.js";import{me}from"./chunk-qqdsv32d.js";import{randomUUID as u}from"crypto";var a=256;function kIr(e=u(),t){if(t!==void 0){let n=re().laneNoticeSlugs;n.set(e,t),i(n)}return e}function EIr(e){return re().laneNoticeSlugs.get(e)}function K_n(){return me("tengu_woolly_honey",{safe:!0})}function R$l(e,t,n,r){let o=re(),s=Date.now();if(e!==void 0)o.commentReads.set(e,{slug:t,ownWordsOnly:n,ownAccount:r}),i(o.commentReads);if(o.commentReadAtBySlug.delete(t),o.commentReadAtBySlug.set(t,s),i(o.commentReadAtBySlug)||!n)o.lastOthersCommentReadAt=s}function vIr(e){return re().commentReads.get(e)}function TIr(e,t){for(let[n,r]of re().commentReadAtBySlug)if(n!==e&&!(Number.isFinite(t)&&r<t))return!0;return!1}function CIr(){return re().lastOthersCommentReadAt}function i(e){if(e.size<=a)return!1;let t=e.keys().next().value;if(t!==void 0)e.delete(t);return!0}
export{kIr,EIr,K_n,R$l,vIr,TIr,CIr};
