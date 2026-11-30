// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{f}from"./chunk-50aq63vs.js";import{c5}from"./chunk-8wjf2a0h.js";import{a,Qa}from"./chunk-maknrb5e.js";function ySt(e){return(e.match(/[A-Z]+(?![a-z])|[A-Z]?[a-z]+|\d+/g)??[]).join("_").toLowerCase()}function nQt(e){return`tool_${ySt(e)}`}function eRe(e){return`cmd_${ySt(e)}`}function BZ(e){return`hook_${ySt(e)}`}function c(e,r){a("tengu_feature_ok",{...r,feature_name:f(e)})}function m(e,r,t){a("tengu_feature_bad",{...t,feature_name:f(e),error_code:c5(r)})}function l(e,r,t){a("tengu_feature_sad",{...t,feature_name:f(e),error_code:c5(r)})}async function No(e,r){try{await Qa("tengu_feature_ok",{...r,feature_name:f(e)})}catch{}}async function en(e,r,t){try{await Qa("tengu_feature_bad",{...t,feature_name:f(e),error_code:c5(r)})}catch{}}async function oi(e,r,t){try{await Qa("tengu_feature_sad",{...t,feature_name:f(e),error_code:c5(r)})}catch{}}async function ss(e,r,t){try{let o=await r();return c(e),o}catch(o){throw m(e,t?.(o)??"error"),o}}
export{ySt,nQt,eRe,BZ,c,m,l,No,en,oi,ss};
