// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{d8s,tk}from"./chunk-bhankhfx.js";import{i}from"./chunk-8k72f2yb.js";import{Jm}from"./chunk-hbrwk192.js";import{ae}from"./chunk-0sar3p2s.js";import{m$s,iE}from"./chunk-g4nrdsaj.js";function V5n(){let r=!1;try{r=Jm()}catch(o){i(o)}try{return r&&m$s()}catch(o){return i(o),!0}}function sE(){if(!V5n())return!1;try{return iE()==="unanswered"}catch(r){return i(r),!0}}function Lwn(){try{ae().organizationAsk.hasHeld=!0}catch(r){i(r)}}function Kta(r){return"origin"in r&&r.origin==="server"}function K5n(r){return(tk()?.[r]??[]).filter(Kta)}function Det(){return K5n("PreToolUse").length>0}function Fmt(){return d8s()||Det()}function Pzl(){return d8s()&&!Det()}
export{V5n,sE,Lwn,Kta,K5n,Det,Fmt,Pzl};
