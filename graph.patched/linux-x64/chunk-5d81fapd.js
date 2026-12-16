// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Fr}from"./chunk-e87mrgwm.js";import{iie,aA,lht}from"./chunk-b8fjhkvc.js";import{di}from"./chunk-3852bp47.js";var BMe="cc-plugin-you-should-know";var u2s={id:"you-should-know-plugin",providerAgnostic:!0,advertisedCommand:"plugin",cooldownSessions:10,maxLifetimeShows:3,content:async(o)=>`Want a side agent watching your back while Claude works? Turn on You should know:
${di("suggestion",o.theme)(`/plugin enable ${BMe}@${Fr}`)}`,isRelevant:async()=>iie(BMe)&&aA(BMe)?.defaultEnabled===!1&&lht(`${BMe}@${Fr}`)===void 0};export{BMe,u2s};
