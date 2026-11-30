// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{tB}from"./chunk-vmea3pdz.js";import{LFn}from"./chunk-msq59pq1.js";import{zGe}from"./chunk-yc52gktf.js";function t(e){if(!Array.isArray(e))return LFn(e);return e.some((r)=>LFn([r]))}function C2e(e){if(t(e))return"seeded-comment";return(Array.isArray(e)?e.map(i):[e]).some((n)=>typeof n==="string"&&zGe(n))?"teammate-reply":void 0}function zsi(e){return C2e(Array.isArray(e)?e.map((r)=>typeof r==="object"&&r!==null&&("text"in r)?{...r,text:o(r.text)}:r):o(e))}function o(e){return typeof e==="string"?e.replaceAll(`<\\${tB}`,`<${tB}`):e}function i(e){return typeof e==="object"&&e!==null&&"text"in e?e.text:void 0}
export{C2e,zsi};
