// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{t}from"./chunk-6h7haswc.js";import{_i}from"./chunk-4xg7wryp.js";import{r}from"./chunk-yqe5b9pc.js";var m4s="[3P telemetry] OTEL diag error:";class nla{error(e,...n){if(r.CLAUDE_CODE_OTEL_DIAG_STDERR)process.stderr.write(`${m4s} ${_i(e)}
`);t(`${m4s} ${e}`,{level:"error"})}warn(e,...n){t(`[3P telemetry] OTEL diag warn: ${e}`,{level:"warn"})}info(e,...n){return}debug(e,...n){return}verbose(e,...n){return}}
export{m4s,nla};
