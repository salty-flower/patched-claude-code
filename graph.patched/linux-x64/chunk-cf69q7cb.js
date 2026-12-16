// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Cg,kU}from"./chunk-rbkrywjk.js";import{sd,f1e,PDe,xme,OR}from"./chunk-e7v5b1rc.js";function p(o,t){let c=Cg(),e=sd(o),n=xme(e,t),a=OR(e,t),s=!(kU()&&!f1e(e,t));return{enabled:c,effectiveWindow:n,threshold:a,enforced:s,source:PDe(e,t)}}function YOl(o){let t;return{notify(c,e){let n=p(c,e);if(t!==void 0&&zzi(t,n))return;t=n,o(n)},reset(){t=void 0}}}function zzi(o,t){return o.enabled===t.enabled&&o.effectiveWindow===t.effectiveWindow&&o.threshold===t.threshold&&o.enforced===t.enforced&&o.source===t.source}
export{YOl,zzi};
