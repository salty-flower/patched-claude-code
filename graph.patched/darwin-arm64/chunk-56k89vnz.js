// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{W}from"./chunk-fq96j556.js";import{createHash as e}from"crypto";function dXr(){return e("sha256").update(`${W()} ${process.hrtime.bigint()}`).digest().readUInt32BE(0)/4294967296}
export{dXr};
