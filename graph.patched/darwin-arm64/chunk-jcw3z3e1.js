// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{oe}from"./chunk-9vf5ftvd.js";import{RWe}from"./chunk-amk8bnm4.js";import{jR,bk}from"./chunk-dy4fbays.js";var l=200,c="started by Claude";function nta(e,{description:s,toolUseId:a,abortController:r,shownToHost:t=!1}){let o=RWe(s,l)||c,i=oe(o,l),n=jR("local_script"),p={...bk(n,"local_script",i.length<o.length?`${i}\u2026`:o,a),type:"local_script",status:"running",outputFile:"",abortController:r,...t&&{shownToHost:t}};return e.register(p),n}var WOc={async kill(e,s,a,r){let t=s.get(e);if(t?.type!=="local_script"||t.status!=="running")return;t.abortController?.abort(r)}};
export{nta,WOc};
