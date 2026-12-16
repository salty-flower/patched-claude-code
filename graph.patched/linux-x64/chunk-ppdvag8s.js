// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{c}from"./chunk-dwtesng1.js";import{i}from"./chunk-j9mjsar2.js";import{hE}from"./chunk-vef8k11y.js";import{O}from"./chunk-s91452mx.js";import{Mxr}from"./chunk-trz6bya5.js";var s=86400000,d=3,l=7+d;function LTr(){try{let t=Mxr();return t===null?{}:{credential_expires_at:t.toISOString()}}catch(t){return i(t),{}}}function Zxl(t=Date.now()){try{let e=Mxr();if(e===null)return null;let{earliest:n,latest:r,daysToEarliest:o}=u(e,t);return`${e.getTime()<=t?`Sign-in may have ended: between ${n} and ${r}`:o<1?`Sign-in ends: any day now, by ${r}`:`Sign-in ends: between ${n} and ${r}`} (${e.toISOString()})`}catch(e){return i(e),null}}function ePl(t=Date.now()){try{let e=Mxr();if(e===null)return;let n=e.getTime()-t;if(n>=l*s)return;let{earliest:r,latest:o,daysToEarliest:a}=u(e,t);hE(n<=0?`Warning: this sign-in may have ended between ${r} and ${o}. If requests are refused, run claude auth login, or use claude setup-token for unattended jobs.
`:a<1?`Warning: this sign-in can end at any time from now until ${o}. Renewing it does not move that date. Run claude auth login now, or use claude setup-token for unattended jobs.
`:`Warning: this sign-in ends between ${r} and ${o} (in ${a} ${O(a,"day")} at the earliest). Renewing it does not move those dates. Run claude auth login before then, or use claude setup-token for unattended jobs.
`),c("oauth_expiry_warning")}catch(e){i(e)}}function u(t,e){let n=t.getTime()-d*s;return{earliest:new Date(n).toISOString().slice(0,10),latest:t.toISOString().slice(0,10),daysToEarliest:Math.floor(n/s)-Math.floor(e/s)}}
export{LTr,Zxl,ePl};
