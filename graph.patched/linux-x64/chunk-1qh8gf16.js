// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{JB}from"./chunk-dak9ecaw.js";import{qNn}from"./chunk-82c6f7rm.js";import{Dze}from"./chunk-bqhgd24a.js";function t(e){if(!Array.isArray(e))return qNn(e);return e.some((r)=>qNn([r]))}function mGe(e){if(t(e))return"seeded-comment";return(Array.isArray(e)?e.map(i):[e]).some((n)=>typeof n==="string"&&Dze(n))?"teammate-reply":void 0}function Coi(e){return mGe(Array.isArray(e)?e.map((r)=>typeof r==="object"&&r!==null&&("text"in r)?{...r,text:o(r.text)}:r):o(e))}function o(e){return typeof e==="string"?e.replaceAll(`<\\${JB}`,`<${JB}`):e}function i(e){return typeof e==="object"&&e!==null&&"text"in e?e.text:void 0}
export{mGe,Coi};
