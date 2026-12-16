// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{je}from"./chunk-e54b0xqx.js";import{_}from"./chunk-6h7haswc.js";import{mn,q}from"./chunk-bg0pb9w3.js";q();class k$s{changed=je();#e=new Map;#n=new Map;values(){return[...this.#e].sort(([e],[n])=>e.length-n.length||(e<n?-1:1)).map(([,e])=>e)}set(e,n){let{hints:i,isTyping:o,isEmptyList:r}=n,t=_([i,o,r]);if(this.#e.set(e,n),this.#n.get(e)!==t)this.#n.set(e,t),this.changed.emit()}delete(e){if(this.#n.delete(e),this.#e.delete(e))this.changed.emit()}}var dEt=mn(null);
export{k$s,dEt};
