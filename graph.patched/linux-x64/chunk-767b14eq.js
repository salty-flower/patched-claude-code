// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{t}from"./chunk-625sh1p3.js";import{Fs}from"./chunk-h1tys0q3.js";import{s}from"./chunk-xc5r471z.js";var _ss="[3P telemetry] OTEL diag error:";class pgi{error(r,...e){if(s.CLAUDE_CODE_OTEL_DIAG_STDERR)process.stderr.write(`${_ss} ${Fs(r)}
`);t(`${_ss} ${r}`,{level:"error"})}warn(r,...e){t(`[3P telemetry] OTEL diag warn: ${r}`,{level:"warn"})}info(r,...e){return}debug(r,...e){return}verbose(r,...e){return}}
export{_ss,pgi};
