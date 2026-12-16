// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{S}from"./chunk-zcwbv349.js";import{tn}from"./chunk-vzc8ps74.js";function Hda(){return S("tengu_ancient_pudding",!1)}async function bjr(e,r){if(Hda()){let t=await tn.get(`/v1/code/ultrareview/${e}`,{...r,auth:"teleport-org",validateStatus:(i)=>i===200||i===404});if(!t.ok||t.status===200)return t}return tn.get(`/v1/ultrareview/${e}`,{...r,auth:"teleport-org"})}
export{Hda,bjr};
