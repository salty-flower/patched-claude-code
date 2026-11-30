// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{d,exn}from"./chunk-8wjf2a0h.js";import{t}from"./chunk-625sh1p3.js";function Wte(o){try{let r=o(),e=typeof r==="object"&&r!==null&&"default"in r?r.default:r;if(typeof e!=="string")throw Error("a bundled text did not load as a string");return e}catch(r){let e=r instanceof Error?r.cause:void 0;throw t(`A bundled text could not be read: ${d(r)}; asset: ${exn(r)}; cause: ${d(e)}`,{level:"error"}),r}}
export{Wte};
