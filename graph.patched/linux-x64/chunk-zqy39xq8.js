// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{watch as i}from"fs";class xLi extends Error{code="ENOENT";syscall="watch"}function GFe(e,c,r){let t=!1,o=(s,a)=>{if(t)return;if(t=!1,t)setImmediate(l,n);c(s,t?null:a)},n=r?i(e,r,o):i(e,o);return n}function l(e){if(e.close(),e.listenerCount("error")>0)e.emit("error",new xLi("ENOENT: the watched folder was deleted"))}
export{xLi,GFe};
