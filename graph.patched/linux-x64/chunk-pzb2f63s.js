// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{B}from"./chunk-kpsx6rkm.js";import{createHash as e}from"crypto";function eyo(){return e("sha256").update(`${B()} ${process.hrtime.bigint()}`).digest().readUInt32BE(0)/4294967296}
export{eyo};
