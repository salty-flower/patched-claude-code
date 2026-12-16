// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{mnl}from"./chunk-v1kyay09.js";import{Yt,dc}from"./chunk-1pdsdjmk.js";import{pn,Oyn}from"./chunk-qzxj00db.js";import{Uot}from"./chunk-pvd3fz43.js";function $Tr(e){return e==="projectSettings"||Uot().gateLocal}function qDs(e){if(e==="userSettings"||e==="projectSettings"&&Oyn())return"every_project";return $Tr(e)?"shared_with_project":void 0}function YTc(){let e={};for(let t of dc){if(!Yt(t)||pn(t)===void 0||t==="localSettings"&&!mnl())continue;let i=qDs(t);if(i!==void 0)e[t]=[i]}return Object.keys(e).length>0?e:void 0}
export{$Tr,qDs,YTc};
