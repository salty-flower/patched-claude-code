// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{ad}from"./chunk-6bm6jz2w.js";import{le}from"./chunk-eektcnv0.js";var Kci=Object.freeze({isKept:!0,isDenied:!1,context:Object.freeze([])});function m(){let o=ad();return{setPromptMentionRunner:o.set,runPromptMention:(e)=>{let r=o.get();return r?r(e):e.read(e.raised,"unhooked").then(()=>Kci)}}}var t=le(m(),(o)=>o.setPromptMentionRunner(null));var xid=t.runPromptMention;var Pid=t.setPromptMentionRunner;export{Kci,xid,Pid};
