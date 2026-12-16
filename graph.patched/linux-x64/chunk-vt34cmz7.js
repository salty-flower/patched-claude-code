// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{wn}from"./chunk-4t2nq8nb.js";import{at}from"./chunk-8j8rfzrq.js";import{pt}from"./chunk-j9mjsar2.js";import{Ee}from"./chunk-n4mqz0z6.js";import{ll,hf,Lxi,gn,ig,S}from"./chunk-v1kyay09.js";import{HT}from"./chunk-2mave78p.js";var o="tengu_toasty_zephyr";function Akt(){if(Ee()!=="firstParty"||pt()||HT()||!ig()||ll().source!=="claude.ai"||!hf()||!Lxi())return null;let e=gn(),n=at(e?.accountUuid),t=at(e?.organizationUuid);return n===null||t===null?null:{key:`${n}/${t}`,accountUuid:n,organizationUuid:t}}function RLo(){return ll().source==="claude.ai"&&!pt()&&!HT()&&!Lxi()&&wn().PRIVACY_CONSENTS_SCOPE_REGISTERED}function SVe(){if(!S(o,!1))return"accountSettings";return Akt()===null?"claudeAi":"consentService"}
export{Akt,RLo,SVe};
