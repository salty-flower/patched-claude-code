// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{We}from"./chunk-9wjmp5tb.js";import{_}from"./chunk-nr4akrds.js";import{hn,q}from"./chunk-1h3emvay.js";q();class Y$s{changed=We();#e=new Map;#n=new Map;values(){return[...this.#e].sort(([e],[n])=>e.length-n.length||(e<n?-1:1)).map(([,e])=>e)}set(e,n){let{hints:i,isTyping:o,isEmptyList:r}=n,t=_([i,o,r]);if(this.#e.set(e,n),this.#n.get(e)!==t)this.#n.set(e,t),this.changed.emit()}delete(e){if(this.#n.delete(e),this.#e.delete(e))this.changed.emit()}}var HAt=hn(null);
export{Y$s,HAt};
