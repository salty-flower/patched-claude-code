// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{f}from"./chunk-4kmw6xf3.js";import{_3}from"./chunk-kn4g4q73.js";import{l,Qa}from"./chunk-twrxk7nz.js";function FSt(e){return(e.match(/[A-Z]+(?![a-z])|[A-Z]?[a-z]+|\d+/g)??[]).join("_").toLowerCase()}function CQt(e){return`tool_${FSt(e)}`}function mRe(e){return`cmd_${FSt(e)}`}function ZZ(e){return`hook_${FSt(e)}`}function c(e,r){l("tengu_feature_ok",{...r,feature_name:f(e)})}function m(e,r,t){l("tengu_feature_bad",{...t,feature_name:f(e),error_code:_3(r)})}function a(e,r,t){l("tengu_feature_sad",{...t,feature_name:f(e),error_code:_3(r)})}async function Nr(e,r){try{await Qa("tengu_feature_ok",{...r,feature_name:f(e)})}catch{}}async function en(e,r,t){try{await Qa("tengu_feature_bad",{...t,feature_name:f(e),error_code:_3(r)})}catch{}}async function si(e,r,t){try{await Qa("tengu_feature_sad",{...t,feature_name:f(e),error_code:_3(r)})}catch{}}async function ss(e,r,t){try{let o=await r();return c(e),o}catch(o){throw m(e,t?.(o)??"error"),o}}
export{FSt,CQt,mRe,ZZ,c,m,a,Nr,en,si,ss};
