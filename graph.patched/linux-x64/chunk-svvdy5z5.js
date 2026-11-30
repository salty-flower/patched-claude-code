// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{wt}from"./chunk-jzd3zvyn.js";import{S7}from"./chunk-6bm6jz2w.js";import{RN}from"./chunk-t23fyhj8.js";function oJi(e,o){if(RN({model:e,leanPrompt:o}))return'Fast file pattern matching. Supports glob patterns like "**/*.js" or "src/**/*.ts". Returns matching file paths sorted by modification time.';return S7()==="default"?n:t}var t=`- Fast file pattern matching tool that works with any codebase size
- Supports glob patterns like "**/*.js" or "src/**/*.ts"
- Returns matching file paths sorted by modification time
- Use this tool when you need to find files by name patterns`,n=`${t}
- When you are doing an open ended search that may require multiple rounds of globbing and grepping, use the ${wt} tool instead (if available)`;
export{oJi};
