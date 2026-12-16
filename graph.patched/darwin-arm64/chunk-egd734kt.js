// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{bR}from"./chunk-p6c67wxy.js";var s={person:null,host:r(),refusesAsk:null};function Rrs(e){return s.person=e,e}function w$n(){return s.person}function odn(e,n,t){return s.host[e]=t,n}function wMd(e){s.refusesAsk=e}function bMd(e){return s.refusesAsk?.(e)===!0}function Hrs(e){return e==="plan"||e==="dontAsk"}function b$n(e){if(e==="served")return o("servedCall")?"servedCall":null;if(o("promptTool"))return"promptTool";return o("callback")&&!bR()?"callback":null}function o(e){return s.host[e]?.()===!0}function r(){return{callback:null,promptTool:null,servedCall:null}}function pje(e){return{...e,suggestions:void 0,personOnly:!0,hooksMayRefuse:!0,hooksMayAllow:e.personOnly!==!0,suppressAlwaysAllowRule:!0}}export{Rrs,w$n,odn,wMd,bMd,Hrs,b$n,pje};
