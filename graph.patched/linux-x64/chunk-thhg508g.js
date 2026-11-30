// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{un}from"./chunk-amfm7m8v.js";import{pt}from"./chunk-9khvbj98.js";import{yt}from"./chunk-tf0snzjn.js";import{be}from"./chunk-wkjwe08f.js";import{Va,Gf,CWs,bn,hb,w}from"./chunk-6bm6jz2w.js";import{oU}from"./chunk-42rsqbv4.js";var o="tengu_toasty_zephyr";function Jot(){if(be()!=="firstParty"||yt()||oU()||!hb()||Va().source!=="claude.ai"||!Gf()||!CWs())return null;let e=bn(),n=pt(e?.accountUuid),t=pt(e?.organizationUuid);return n===null||t===null?null:{key:`${n}/${t}`,accountUuid:n,organizationUuid:t}}function eor(){return Va().source==="claude.ai"&&!yt()&&!oU()&&!CWs()&&un().PRIVACY_CONSENTS_SCOPE_REGISTERED}function j0e(){if(!w(o,!1))return"accountSettings";return Jot()===null?"claudeAi":"consentService"}
export{Jot,eor,j0e};
