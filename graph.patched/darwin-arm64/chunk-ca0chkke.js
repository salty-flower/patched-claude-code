// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
function dje(r){let n=/^git version (\d+)\.(\d+)\.(\d+)/.exec(r.trim());return n===null?null:{major:Number(n[1]),minor:Number(n[2]),patch:Number(n[3])}}function oLd(r){return r!==null&&(r.major>2||r.major===2&&r.minor>=32)}function rLd(r){return r!==null&&(r.major>2||r.major===2&&r.minor>=32)}function sLd(r){return r!==null&&(r.major>2||r.major===2&&r.minor>=35)}function iLd(r){return r!==null&&(r.major>2||r.major===2&&r.minor>=36)}
export{dje,oLd,rLd,sLd,iLd};
