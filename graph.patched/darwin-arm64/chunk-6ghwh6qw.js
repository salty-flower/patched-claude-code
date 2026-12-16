// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{xg,T$}from"./chunk-4vx7ys99.js";import{sd,RBe,jLe,Ume,DR}from"./chunk-872997pb.js";function p(o,t){let c=xg(),e=sd(o),n=Ume(e,t),a=DR(e,t),s=!(T$()&&!RBe(e,t));return{enabled:c,effectiveWindow:n,threshold:a,enforced:s,source:jLe(e,t)}}function pLl(o){let t;return{notify(c,e){let n=p(c,e);if(t!==void 0&&Pzi(t,n))return;t=n,o(n)},reset(){t=void 0}}}function Pzi(o,t){return o.enabled===t.enabled&&o.effectiveWindow===t.effectiveWindow&&o.threshold===t.threshold&&o.enforced===t.enforced&&o.source===t.source}
export{pLl,Pzi};
