// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{gR}from"./chunk-rj7j1d01.js";var s={person:null,host:r(),refusesAsk:null};function ars(e){return s.person=e,e}function sUn(){return s.person}function Gln(e,n,t){return s.host[e]=t,n}function KMd(e){s.refusesAsk=e}function VMd(e){return s.refusesAsk?.(e)===!0}function lrs(e){return e==="plan"||e==="dontAsk"}function iUn(e){if(e==="served")return o("servedCall")?"servedCall":null;if(o("promptTool"))return"promptTool";return o("callback")&&!gR()?"callback":null}function o(e){return s.host[e]?.()===!0}function r(){return{callback:null,promptTool:null,servedCall:null}}function rWe(e){return{...e,suggestions:void 0,personOnly:!0,hooksMayRefuse:!0,hooksMayAllow:e.personOnly!==!0,suppressAlwaysAllowRule:!0}}export{ars,sUn,Gln,KMd,VMd,lrs,iUn,rWe};
