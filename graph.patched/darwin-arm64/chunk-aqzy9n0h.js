// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{ld}from"./chunk-0sar3p2s.js";import{le}from"./chunk-eektcnv0.js";var mfi=Object.freeze({isKept:!0,isDenied:!1,context:Object.freeze([])});function m(){let o=ld();return{setPromptMentionRunner:o.set,runPromptMention:(e)=>{let r=o.get();return r?r(e):e.read(e.raised,"unhooked").then(()=>mfi)}}}var t=le(m(),(o)=>o.setPromptMentionRunner(null));var Nld=t.runPromptMention;var Fld=t.setPromptMentionRunner;export{mfi,Nld,Fld};
