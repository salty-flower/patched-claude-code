// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{v}from"./chunk-942w3q9z.js";import*as r from"fs/promises";import*as o from"path";function Dar(e={}){return{fs:r,path:o,platform:()=>v(),...e}}async function Lar(e,t){return t.isRootNameExchangeable===!0?e.path.join(await e.fs.realpath(e.path.dirname(t.realRoot)),e.path.basename(t.realRoot)):e.fs.realpath(t.realRoot)}
export{Dar,Lar};
