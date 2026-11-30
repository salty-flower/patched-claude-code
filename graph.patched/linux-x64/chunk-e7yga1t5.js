// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{S,f}from"./chunk-50aq63vs.js";import{a}from"./chunk-maknrb5e.js";import{EEt,Jbe,zde,nis,ris}from"./chunk-q5ewgpv1.js";var bEt={accepted:"Allowed",declined:"Not allowed",unset:"Not asked yet"},t="Turned off by your organization's settings (remoteTools.allowUnattendedServing)",o="Turned off in your user settings (remoteTools.allowUnattendedServing: false in ~/.claude/settings.json) \u2014 remove it there to re-enable";function Vpr(){return nis()==="user"?o:t}function rso(e){return Jbe()!=="unset"||ris()||e}function oso(){return Jbe()==="accepted"||ris()}async function sso(e){if(e==="accepted"&&zde())return"forbidden";let n=e==="accepted"?"accepted":Jbe()==="accepted"?"revoked":"declined";if(!await EEt(e))return"not_saved";return a("tengu_served_unattended_consent",{action:f(n),surface:S("cli")}),"saved"}
export{bEt,Vpr,rso,oso,sso};
