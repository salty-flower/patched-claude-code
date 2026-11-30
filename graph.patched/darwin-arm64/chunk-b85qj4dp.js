// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Ps}from"./chunk-hbrwk192.js";import{s4e,YI,n8t}from"./chunk-2keg82mt.js";import{As}from"./chunk-djtg6std.js";var eke="cc-plugin-you-should-know";var $ns={id:"you-should-know-plugin",providerAgnostic:!0,advertisedCommand:"plugin",cooldownSessions:10,maxLifetimeShows:3,content:async(o)=>`Want a side agent watching your back while Claude works? Turn on You should know:
${As("suggestion",o.theme)(`/plugin enable ${eke}@${Ps}`)}`,isRelevant:async()=>s4e(eke)&&YI(eke)?.defaultEnabled===!1&&n8t(`${eke}@${Ps}`)===void 0};export{eke,$ns};
