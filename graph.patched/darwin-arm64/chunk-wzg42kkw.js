// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{_m,p$}from"./chunk-dyp53v0b.js";import{wd,yOe,Uke,xse,ak}from"./chunk-yc52gktf.js";function s(o,t){let c=_m(),e=wd(o),n=xse(e,t),a=ak(e,t),r=!(p$()&&!yOe(e,t));return{enabled:c,effectiveWindow:n,threshold:a,enforced:r,source:Uke(e,t)}}function rLa(o){let t;return{notify(c,e){let n=s(c,e);if(t!==void 0&&hJs(t,n))return;t=n,o(n)},reset(){t=void 0}}}function hJs(o,t){return o.enabled===t.enabled&&o.effectiveWindow===t.effectiveWindow&&o.threshold===t.threshold&&o.enforced===t.enforced&&o.source===t.source}
export{rLa,hJs};
