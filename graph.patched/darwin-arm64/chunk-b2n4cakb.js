// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{createHash as t}from"crypto";var TMr="X-Ccs-Host-Assertion";function JBl(s){return`/v1/code/sessions/${s}/worker/events`}function QBl(s){return t("sha256").update(s).digest("base64url")}
export{TMr,JBl,QBl};
