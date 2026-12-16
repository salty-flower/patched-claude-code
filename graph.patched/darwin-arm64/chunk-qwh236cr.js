// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{w,p}from"./chunk-xw6rnqhx.js";import{l}from"./chunk-8b9dd5cn.js";import{r4e,aLe,A7,bqs,kqs}from"./chunk-5y9s6s8q.js";var Nct={accepted:"Allowed",declined:"Not allowed",unset:"Not asked yet"},t="Turned off by your organization's settings (remoteTools.allowUnattendedServing)",o="Turned off in your user settings (remoteTools.allowUnattendedServing: false in ~/.claude/settings.json) \u2014 remove it there to re-enable";function PGo(){return bqs()==="user"?o:t}function d2r(e){return aLe()!=="unset"||kqs()||e}function c2r(){return aLe()==="accepted"||kqs()}async function u2r(e){if(e==="accepted"&&A7())return"forbidden";let n=e==="accepted"?"accepted":aLe()==="accepted"?"revoked":"declined";if(!await r4e(e))return"not_saved";return l("tengu_served_unattended_consent",{action:p(n),surface:w("cli")}),"saved"}
export{Nct,PGo,d2r,c2r,u2r};
