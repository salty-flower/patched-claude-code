// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{p}from"./chunk-xw6rnqhx.js";import{l}from"./chunk-8b9dd5cn.js";import{sb}from"./chunk-tgp4zzcj.js";import{fht}from"./chunk-x7ghce7b.js";function NAn(){return sb()||fht()}function YIl(e){switch(e.kind){case"elsewhere":return"elsewhere";case"nowhere":return e.hasOwnSessionRecord?"here_only":"nowhere";case"unknown":return e.why==="not_looked"?"not_looked":"unknown"}}function fvr(e,o){l("tengu_remote_attach_record_lookup",{outcome:p(e),entry_point:p(o)})}
export{NAn,YIl,fvr};
