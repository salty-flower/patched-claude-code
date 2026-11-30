// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{un}from"./chunk-1c10e5ys.js";import{pt}from"./chunk-3zwng69k.js";import{yt}from"./chunk-8k72f2yb.js";import{be}from"./chunk-mv82w4aa.js";import{Ka,zf,X2s,bn,_b,w}from"./chunk-0sar3p2s.js";import{lU}from"./chunk-9sk6fpbx.js";var o="tengu_toasty_zephyr";function yst(){if(be()!=="firstParty"||yt()||lU()||!_b()||Ka().source!=="claude.ai"||!zf()||!X2s())return null;let e=bn(),n=pt(e?.accountUuid),t=pt(e?.organizationUuid);return n===null||t===null?null:{key:`${n}/${t}`,accountUuid:n,organizationUuid:t}}function Bro(){return Ka().source==="claude.ai"&&!yt()&&!lU()&&!X2s()&&un().PRIVACY_CONSENTS_SCOPE_REGISTERED}function ZLe(){if(!w(o,!1))return"accountSettings";return yst()===null?"claudeAi":"consentService"}
export{yst,Bro,ZLe};
