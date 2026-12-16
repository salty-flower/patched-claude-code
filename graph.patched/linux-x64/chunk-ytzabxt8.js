// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{oe}from"./chunk-s91452mx.js";import{pje}from"./chunk-75x5jcxz.js";import{FR,yk}from"./chunk-7cpx77c6.js";var l=200,c="started by Claude";function XZi(e,{description:s,toolUseId:a,abortController:r,shownToHost:t=!1}){let o=pje(s,l)||c,i=oe(o,l),n=FR("local_script"),p={...yk(n,"local_script",i.length<o.length?`${i}\u2026`:o,a),type:"local_script",status:"running",outputFile:"",abortController:r,...t&&{shownToHost:t}};return e.register(p),n}var qRc={async kill(e,s,a,r){let t=s.get(e);if(t?.type!=="local_script"||t.status!=="running")return;t.abortController?.abort(r)}};
export{XZi,qRc};
