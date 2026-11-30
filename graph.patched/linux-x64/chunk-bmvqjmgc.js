// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{A}from"./chunk-04a43aph.js";import*as r from"fs/promises";import*as o from"path";function l0r(e={}){return{fs:r,path:o,platform:()=>A(),...e}}async function d0r(e,t){return t.isRootNameExchangeable===!0?e.path.join(await e.fs.realpath(e.path.dirname(t.realRoot)),e.path.basename(t.realRoot)):e.fs.realpath(t.realRoot)}
export{l0r,d0r};
