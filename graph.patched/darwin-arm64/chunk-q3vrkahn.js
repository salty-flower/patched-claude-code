// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{ghe,gpt}from"./chunk-gbr7rnb5.js";import{RZd}from"./chunk-zcwbv349.js";var i=null,r={loadCore(){let{Highlighter:e}=((...args)=>{const value=import.meta.require(...args);return typeof args[0]==="string"&&args[0].endsWith(".embedded.txt")?value.default:value})("./chunk-1n9hzyrn.js");return new e},resolveId:gpt,get loaders(){let{LOADERS:e}=((...args)=>{const value=import.meta.require(...args);return typeof args[0]==="string"&&args[0].endsWith(".embedded.txt")?value.default:value})("./chunk-3gka3mxk.js");return e},subLanguageDeps:RZd,compiledPatterns:i?.PATTERNS};function rFo(){return ghe.core(r)}function XNl(e,t){return ghe.highlightUnderMessage(r,e,t)}function qVe(e){return ghe.ensureLanguage(e,r)}
export{rFo,XNl,qVe};
