// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
function aIe(r){let n=/^git version (\d+)\.(\d+)\.(\d+)/.exec(r.trim());return n===null?null:{major:Number(n[1]),minor:Number(n[2]),patch:Number(n[3])}}function yMl(r){return r!==null&&(r.major>2||r.major===2&&r.minor>=32)}function SMl(r){return r!==null&&(r.major>2||r.major===2&&r.minor>=32)}function wMl(r){return r!==null&&(r.major>2||r.major===2&&r.minor>=35)}function bMl(r){return r!==null&&(r.major>2||r.major===2&&r.minor>=36)}
export{aIe,yMl,SMl,wMl,bMl};
