// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{$3s,ek}from"./chunk-kpsx6rkm.js";import{i}from"./chunk-tf0snzjn.js";import{Xm}from"./chunk-rkap53dk.js";import{ae}from"./chunk-6bm6jz2w.js";import{zNs,sE}from"./chunk-xahaenq3.js";function s3n(){let r=!1;try{r=Xm()}catch(o){i(o)}try{return r&&zNs()}catch(o){return i(o),!0}}function oE(){if(!s3n())return!1;try{return sE()==="unanswered"}catch(r){return i(r),!0}}function dwn(){try{ae().organizationAsk.hasHeld=!0}catch(r){i(r)}}function sea(r){return"origin"in r&&r.origin==="server"}function i3n(r){return(ek()?.[r]??[]).filter(sea)}function wet(){return i3n("PreToolUse").length>0}function Smt(){return $3s()||wet()}function yGl(){return $3s()&&!wet()}
export{s3n,oE,dwn,sea,i3n,wet,Smt,yGl};
