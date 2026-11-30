// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{_m,d$}from"./chunk-9kc8epya.js";import{Sd,iPe,Ake,gse,ik}from"./chunk-bqhgd24a.js";function s(o,t){let c=_m(),e=Sd(o),n=gse(e,t),a=ik(e,t),r=!(d$()&&!iPe(e,t));return{enabled:c,effectiveWindow:n,threshold:a,enforced:r,source:Ake(e,t)}}function fDa(o){let t;return{notify(c,e){let n=s(c,e);if(t!==void 0&&z7s(t,n))return;t=n,o(n)},reset(){t=void 0}}}function z7s(o,t){return o.enabled===t.enabled&&o.effectiveWindow===t.effectiveWindow&&o.threshold===t.threshold&&o.enforced===t.enforced&&o.source===t.source}
export{fDa,z7s};
