// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{createHash as t}from"crypto";var SDr="X-Ccs-Host-Assertion";function SUl(s){return`/v1/code/sessions/${s}/worker/events`}function wUl(s){return t("sha256").update(s).digest("base64url")}
export{SDr,SUl,wUl};
