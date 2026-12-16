// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Za}from"./chunk-9fdfdass.js";var lna=Object.freeze({isKept:!0,isDenied:!1,context:Object.freeze([])});function m(){let r=Za();return{setPromptMentionRunner:r.set,runPromptMention:(t)=>{let e=r.get();return e?e(t):t.read(t.raised,"unhooked").then(()=>lna)}}}var o=m();var Ohc=o.runPromptMention;var Ihc=o.setPromptMentionRunner;export{lna,Ohc,Ihc};
