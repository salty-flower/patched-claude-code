// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{f}from"./chunk-50aq63vs.js";import{a}from"./chunk-maknrb5e.js";import{LS}from"./chunk-k37d18tb.js";import{rQe}from"./chunk-e1wakzmj.js";function xZt(){return LS()||rQe()}function aMa(e){switch(e.kind){case"elsewhere":return"elsewhere";case"nowhere":return e.hasOwnSessionRecord?"here_only":"nowhere";case"unknown":return e.why==="not_looked"?"not_looked":"unknown"}}function d6r(e,o){a("tengu_remote_attach_record_lookup",{outcome:f(e),entry_point:f(o)})}
export{xZt,aMa,d6r};
