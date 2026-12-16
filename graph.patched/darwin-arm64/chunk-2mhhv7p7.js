// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{el}from"./chunk-n1nfzdb5.js";var Boa=Object.freeze({isKept:!0,isDenied:!1,context:Object.freeze([])});function m(){let r=el();return{setPromptMentionRunner:r.set,runPromptMention:(t)=>{let e=r.get();return e?e(t):t.read(t.raised,"unhooked").then(()=>Boa)}}}var o=m();var Ayc=o.runPromptMention;var Eyc=o.setPromptMentionRunner;export{Boa,Ayc,Eyc};
