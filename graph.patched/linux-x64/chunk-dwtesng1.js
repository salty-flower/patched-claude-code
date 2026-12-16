// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{p}from"./chunk-rmwzrnq2.js";import{Lle}from"./chunk-dw4qt6hy.js";import{l,Rl}from"./chunk-xct2rwx3.js";function TNt(e){return(e.match(/[A-Z]+(?![a-z])|[A-Z]?[a-z]+|\d+/g)??[]).join("_").toLowerCase()}function Ubn(e){return`tool_${TNt(e)}`}function eUe(e){return`cmd_${TNt(e)}`}function bee(e){return`hook_${TNt(e)}`}function c(e,r){l("tengu_feature_ok",{...r,feature_name:p(e)})}function m(e,r,t){l("tengu_feature_bad",{...t,feature_name:p(e),error_code:Lle(r)})}function a(e,r,t){l("tengu_feature_sad",{...t,feature_name:p(e),error_code:Lle(r)})}async function qr(e,r){try{await Rl("tengu_feature_ok",{...r,feature_name:p(e)})}catch{}}async function rn(e,r,t){try{await Rl("tengu_feature_bad",{...t,feature_name:p(e),error_code:Lle(r)})}catch{}}async function qs(e,r,t){try{await Rl("tengu_feature_sad",{...t,feature_name:p(e),error_code:Lle(r)})}catch{}}async function Hs(e,r,t){try{let o=await r();return c(e),o}catch(o){throw m(e,t?.(o)??"error"),o}}
export{TNt,Ubn,eUe,bee,c,m,a,qr,rn,qs,Hs};
