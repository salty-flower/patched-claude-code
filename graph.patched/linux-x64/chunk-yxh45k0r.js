// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Hl}from"./chunk-a47n0g33.js";import{readlink as t}from"fs/promises";async function ZTn(r,i){let e=await t(`/proc/self/fd/${r.fd}`);if(e!==i||Hl(e))throw Error("the path changed while it was being opened")}
export{ZTn};
