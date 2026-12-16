// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{VBe,Sh}from"./chunk-zmk56py6.js";import{z4t}from"./chunk-tbs0hx41.js";function gHo(e){let{name:s,config:n,type:i}=e,t=(r="")=>r&&Sh(s,n,r);switch(e.type){case"connected":return{state:i,isSessionTokenRejected:e.discoveryBearerRejected,unlisted:{tools:e.toolsListError?{kind:"server",message:t(e.toolsListError)}:void 0,skills:z4t(e)?{kind:"server",message:""}:void 0}};case"failed":{let r=e.errorCode;return{state:i,failure:{kind:"unreachable",message:t(e.error),code:t(r)===r?r:void 0,detail:t(e.displayDetail),at:VBe(s,n,{detail:"origin"})}}}case"needs-auth":{let[r,d]=[t(e.error),t(e.serverMessage)];return{state:i,failure:{kind:"auth",message:r,detail:d}}}default:return{state:i,heldBy:e.type==="disabled"?e.heldBy:void 0}}}
export{gHo};
