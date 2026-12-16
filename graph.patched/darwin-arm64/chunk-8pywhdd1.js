// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import"./chunk-68zhbaj2.js";import{mEi,S7a}from"./chunk-22w1ekb3.js";var r=/<\/(?:body|html)[\t\n\f\r />]/i;function o(n){if(!r.test(n))return n.length;let t=-1;if(!S7a(n,{startTag({lowerName:e}){if(e!=="html")t=-1;return mEi.get(e)??"markup"},endTag({lowerName:e,start:i}){if(e!=="body"&&e!=="html")t=-1;else if(t<0)t=i},text(e){if(/[^\t\n\f ]/.test(e))t=-1},comment(){},doctype(){},readsCdata:()=>!1}))return;return t>=0?t:n.length}export{o as runtimeBlockInsertionIndex};
