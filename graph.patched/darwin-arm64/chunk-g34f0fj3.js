// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{p}from"./chunk-xw6rnqhx.js";import{zle}from"./chunk-gxs6n6hw.js";import{l,Hl}from"./chunk-8b9dd5cn.js";function JNt(e){return(e.match(/[A-Z]+(?![a-z])|[A-Z]?[a-z]+|\d+/g)??[]).join("_").toLowerCase()}function wkn(e){return`tool_${JNt(e)}`}function p$e(e){return`cmd_${JNt(e)}`}function xee(e){return`hook_${JNt(e)}`}function c(e,r){l("tengu_feature_ok",{...r,feature_name:p(e)})}function m(e,r,t){l("tengu_feature_bad",{...t,feature_name:p(e),error_code:zle(r)})}function a(e,r,t){l("tengu_feature_sad",{...t,feature_name:p(e),error_code:zle(r)})}async function qr(e,r){try{await Hl("tengu_feature_ok",{...r,feature_name:p(e)})}catch{}}async function rn(e,r,t){try{await Hl("tengu_feature_bad",{...t,feature_name:p(e),error_code:zle(r)})}catch{}}async function Xs(e,r,t){try{await Hl("tengu_feature_sad",{...t,feature_name:p(e),error_code:zle(r)})}catch{}}async function Fs(e,r,t){try{let o=await r();return c(e),o}catch(o){throw m(e,t?.(o)??"error"),o}}
export{JNt,wkn,p$e,xee,c,m,a,qr,rn,Xs,Fs};
