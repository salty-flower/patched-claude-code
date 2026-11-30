// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{S,f}from"./chunk-4kmw6xf3.js";import{l}from"./chunk-twrxk7nz.js";import{VEt,cke,rce,tas,nas}from"./chunk-kk1np1b3.js";var GEt={accepted:"Allowed",declined:"Not allowed",unset:"Not asked yet"},t="Turned off by your organization's settings (remoteTools.allowUnattendedServing)",o="Turned off in your user settings (remoteTools.allowUnattendedServing: false in ~/.claude/settings.json) \u2014 remove it there to re-enable";function kmo(){return tas()==="user"?o:t}function Hsr(e){return cke()!=="unset"||nas()||e}function Dsr(){return cke()==="accepted"||nas()}async function Lsr(e){if(e==="accepted"&&rce())return"forbidden";let n=e==="accepted"?"accepted":cke()==="accepted"?"revoked":"declined";if(!await VEt(e))return"not_saved";return l("tengu_served_unattended_consent",{action:f(n),surface:S("cli")}),"saved"}
export{GEt,kmo,Hsr,Dsr,Lsr};
