// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{t}from"./chunk-nr4akrds.js";import{Si}from"./chunk-59vr3p8v.js";import{r}from"./chunk-3sgya0kt.js";var ZKs="[3P telemetry] OTEL diag error:";class gca{error(e,...n){if(r.CLAUDE_CODE_OTEL_DIAG_STDERR)process.stderr.write(`${ZKs} ${Si(e)}
`);t(`${ZKs} ${e}`,{level:"error"})}warn(e,...n){t(`[3P telemetry] OTEL diag warn: ${e}`,{level:"warn"})}info(e,...n){return}debug(e,...n){return}verbose(e,...n){return}}
export{ZKs,gca};
