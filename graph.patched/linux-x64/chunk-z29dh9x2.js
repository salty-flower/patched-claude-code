// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{j}from"./chunk-jrabtc4a.js";import{createHash as e}from"crypto";function C9r(){return e("sha256").update(`${j()} ${process.hrtime.bigint()}`).digest().readUInt32BE(0)/4294967296}
export{C9r};
