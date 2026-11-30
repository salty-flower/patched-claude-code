// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{t}from"./chunk-7f9wwz2z.js";import{$s}from"./chunk-c3zv5pw1.js";import{s}from"./chunk-e49737k9.js";var Tis="[3P telemetry] OTEL diag error:";class L_i{error(r,...e){if(s.CLAUDE_CODE_OTEL_DIAG_STDERR)process.stderr.write(`${Tis} ${$s(r)}
`);t(`${Tis} ${r}`,{level:"error"})}warn(r,...e){t(`[3P telemetry] OTEL diag warn: ${r}`,{level:"warn"})}info(r,...e){return}debug(r,...e){return}verbose(r,...e){return}}
export{Tis,L_i};
