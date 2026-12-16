// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
var n={handed:void 0,holds:0};function C8a(e){e.set(n.holds>0?1:e.scale),n.handed=e}function Rpn(){return n.handed?.scale}function o(){n.holds++;let{handed:e}=n;if(e!==void 0&&e.scale!==1)e.set(1)}function i(){n.holds--;let{handed:e}=n;if(n.holds===0&&e!==void 0&&e.scale!==1)e.set(e.scale)}function GGn(e){o();try{return e()}finally{i()}}async function R8a(e){o();try{return await e()}finally{i()}}
export{C8a,Rpn,GGn,R8a};
