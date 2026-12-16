// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Fr}from"./chunk-0tke9r7c.js";import{hie,cT,Rht}from"./chunk-rj49143t.js";import{ci}from"./chunk-yqacwge2.js";var QPe="cc-plugin-you-should-know";var Dzs={id:"you-should-know-plugin",providerAgnostic:!0,advertisedCommand:"plugin",cooldownSessions:10,maxLifetimeShows:3,content:async(o)=>`Want a side agent watching your back while Claude works? Turn on You should know:
${ci("suggestion",o.theme)(`/plugin enable ${QPe}@${Fr}`)}`,isRelevant:async()=>hie(QPe)&&cT(QPe)?.defaultEnabled===!1&&Rht(`${QPe}@${Fr}`)===void 0};export{QPe,Dzs};
