// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{f}from"./chunk-4kmw6xf3.js";import{l}from"./chunk-twrxk7nz.js";import{LS}from"./chunk-qzhfh1f4.js";import{yQe}from"./chunk-de9vbn8k.js";function YZt(){return LS()||yQe()}function GHa(e){switch(e.kind){case"elsewhere":return"elsewhere";case"nowhere":return e.hasOwnSessionRecord?"here_only":"nowhere";case"unknown":return e.why==="not_looked"?"not_looked":"unknown"}}function J4o(e,o){l("tengu_remote_attach_record_lookup",{outcome:f(e),entry_point:f(o)})}
export{YZt,GHa,J4o};
