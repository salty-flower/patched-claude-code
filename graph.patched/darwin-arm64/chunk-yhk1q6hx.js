// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{ee}from"./chunk-rtrpjy8e.js";import{Oxe}from"./chunk-1wv3jf74.js";import{KC,Qw}from"./chunk-bkhq5d6w.js";var l=200,c="started by Claude";function Mdi(e,{description:r,toolUseId:a,abortController:s,shownToHost:t=!1}){let o=Oxe(r,l)||c,i=ee(o,l),n=KC("local_script"),p={...Qw(n,"local_script",i.length<o.length?`${i}\u2026`:o,a),type:"local_script",status:"running",outputFile:"",abortController:s,...t&&{shownToHost:t}};return e.register(p),n}var Twd={async kill(e,r,a,s){let t=r.get(e);if(t?.type!=="local_script"||t.status!=="running")return;t.abortController?.abort(s)}};
export{Mdi,Twd};
