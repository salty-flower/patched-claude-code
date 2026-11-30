// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{On,w,R8t,km}from"./chunk-6bm6jz2w.js";import{I$,wIt,mNr}from"./chunk-k37d18tb.js";var zst="tengu_violin_willow";function v9r(){try{let{value:e,source:o}=On(zst,!1);return km(o)?e===!0:void 0}catch{return}}function q$t(){try{return w(zst,!1)}catch{return!1}}function NYe(){return mNr()&&v9r()===!0}function Ubt({cloudClient:e}){if(wIt())return"tengu_violin_wood";return e&&v9r()===!1?zst:void 0}async function Dti({cloudClient:e}){try{return await I$()&&(!e||await R8t(zst))}catch{return!1}}
export{zst,v9r,q$t,NYe,Ubt,Dti};
