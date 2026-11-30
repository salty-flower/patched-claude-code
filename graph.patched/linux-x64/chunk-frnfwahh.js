// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Ps}from"./chunk-rkap53dk.js";import{V4e,YI,RYt}from"./chunk-19e38hnh.js";import{As}from"./chunk-2zend4vf.js";var Bbe="cc-plugin-you-should-know";var $ts={id:"you-should-know-plugin",providerAgnostic:!0,advertisedCommand:"plugin",cooldownSessions:10,maxLifetimeShows:3,content:async(o)=>`Want a side agent watching your back while Claude works? Turn on You should know:
${As("suggestion",o.theme)(`/plugin enable ${Bbe}@${Ps}`)}`,isRelevant:async()=>V4e(Bbe)&&YI(Bbe)?.defaultEnabled===!1&&RYt(`${Bbe}@${Ps}`)===void 0};export{Bbe,$ts};
