// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{createHash as t}from"crypto";var Odo="X-Ccs-Host-Assertion";function Ael(s){return`/v1/code/sessions/${s}/worker/events`}function Cel(s){return t("sha256").update(s).digest("base64url")}
export{Odo,Ael,Cel};
