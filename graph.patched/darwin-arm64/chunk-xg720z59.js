// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{bt}from"./chunk-me1t8ztj.js";import{x7}from"./chunk-0sar3p2s.js";import{ON}from"./chunk-13cgj4k7.js";function YQi(e,o){if(ON({model:e,leanPrompt:o}))return'Fast file pattern matching. Supports glob patterns like "**/*.js" or "src/**/*.ts". Returns matching file paths sorted by modification time.';return x7()==="default"?n:t}var t=`- Fast file pattern matching tool that works with any codebase size
- Supports glob patterns like "**/*.js" or "src/**/*.ts"
- Returns matching file paths sorted by modification time
- Use this tool when you need to find files by name patterns`,n=`${t}
- When you are doing an open ended search that may require multiple rounds of globbing and grepping, use the ${bt} tool instead (if available)`;
export{YQi};
