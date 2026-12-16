// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{wn}from"./chunk-hg98pbfq.js";import{at}from"./chunk-23k6rn55.js";import{pt}from"./chunk-9yd6jbks.js";import{Ae}from"./chunk-n9rrw51h.js";import{dl,_f,xOi,gn,ag,S}from"./chunk-zcwbv349.js";import{$C}from"./chunk-v7pbmb70.js";var o="tengu_toasty_zephyr";function jkt(){if(Ae()!=="firstParty"||pt()||$C()||!ag()||dl().source!=="claude.ai"||!_f()||!xOi())return null;let e=gn(),n=at(e?.accountUuid),t=at(e?.organizationUuid);return n===null||t===null?null:{key:`${n}/${t}`,accountUuid:n,organizationUuid:t}}function PDo(){return dl().source==="claude.ai"&&!pt()&&!$C()&&!xOi()&&wn().PRIVACY_CONSENTS_SCOPE_REGISTERED}function OVe(){if(!S(o,!1))return"accountSettings";return jkt()===null?"claudeAi":"consentService"}
export{jkt,PDo,OVe};
