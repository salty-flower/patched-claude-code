// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{p}from"./chunk-rmwzrnq2.js";import{l}from"./chunk-xct2rwx3.js";import{rb}from"./chunk-edhd8qdb.js";import{Kmt}from"./chunk-bbh6ydbx.js";function sEn(){return rb()||Kmt()}function EPl(e){switch(e.kind){case"elsewhere":return"elsewhere";case"nowhere":return e.hasOwnSessionRecord?"here_only":"nowhere";case"unknown":return e.why==="not_looked"?"not_looked":"unknown"}}function ZTr(e,o){l("tengu_remote_attach_record_lookup",{outcome:p(e),entry_point:p(o)})}
export{sEn,EPl,ZTr};
