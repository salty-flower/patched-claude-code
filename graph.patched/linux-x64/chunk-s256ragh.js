// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{ee}from"./chunk-ep78artf.js";import{_xe}from"./chunk-ztte8mk7.js";import{KA,Xw}from"./chunk-ekfnqr8w.js";var l=200,c="started by Claude";function tli(e,{description:r,toolUseId:a,abortController:s,shownToHost:t=!1}){let o=_xe(r,l)||c,i=ee(o,l),n=KA("local_script"),p={...Xw(n,"local_script",i.length<o.length?`${i}\u2026`:o,a),type:"local_script",status:"running",outputFile:"",abortController:s,...t&&{shownToHost:t}};return e.register(p),n}var hyd={async kill(e,r,a,s){let t=r.get(e);if(t?.type!=="local_script"||t.status!=="running")return;t.abortController?.abort(s)}};
export{tli,hyd};
