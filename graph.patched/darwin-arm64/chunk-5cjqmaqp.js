// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
var n={handed:void 0,holds:0};function ZYa(e){e.set(n.holds>0?1:e.scale),n.handed=e}function lmn(){return n.handed?.scale}function o(){n.holds++;let{handed:e}=n;if(e!==void 0&&e.scale!==1)e.set(1)}function i(){n.holds--;let{handed:e}=n;if(n.holds===0&&e!==void 0&&e.scale!==1)e.set(e.scale)}function xGn(e){o();try{return e()}finally{i()}}async function eXa(e){o();try{return await e()}finally{i()}}
export{ZYa,lmn,xGn,eXa};
