// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Pit,k1e,Nqn}from"./chunk-7rezsny7.js";import{hi}from"./chunk-b5ecgycf.js";import{types as u}from"util";function s(){let{stack:e}=Error();if(typeof e!=="string"||Error.stackTraceLimit<8)return"unread";return e.includes("processTicksAndRejections")?"tick":"clean"}async function xUe(){await void 0;let e=s();while(e!=="clean")await hi(),e=e==="tick"?s():"clean"}function Ren(e){xUe().then(e)}function a(e,t){if(s()==="clean")e(t);else Ren(()=>e(t))}function Hra(e){if(!u.isPromise(e)||Object.getPrototypeOf(e)!==Promise.prototype)return e;return{__proto__:null,then:Object.setPrototypeOf((r,o)=>{e.then((n)=>a(r,n),(n)=>a(o,n))},null)}}function $Wo(e){let t=((...args)=>{const value=import.meta.require(...args);return typeof args[0]==="string"&&args[0].endsWith(".embedded.txt")?value.default:value})("./chunk-p3c74j0z.js"),r;return t.full(e,(o)=>{for(let n of p(o))if(n?.type==="MemberExpression"&&n.object.type==="Super")r=Math.min(r??1/0,n.start)}),r}var nUr="Write this.x = value where x has no setter, or Reflect.set(Parent.prototype, 'x', value, this). In a static method, use Parent in place of Parent.prototype.";function p(e){switch(e.type){case"AssignmentExpression":case"AssignmentPattern":case"ForInStatement":case"ForOfStatement":return[e.left];case"UpdateExpression":case"RestElement":return[e.argument];case"UnaryExpression":return e.operator==="delete"?[e.argument]:[];case"ArrayPattern":return e.elements;case"ObjectPattern":return e.properties.map((t)=>t.type==="RestElement"?t.argument:t.value);default:return[]}}import*as c from"vm";var UWo=`(() => {
  const msg = 'import() is not available in this script.'
  const err = Object.freeze({
    __proto__: null,
    name: 'Error',
    message: msg,
    stack: 'Error: ' + msg,
    toString: Object.freeze(() => 'Error: ' + msg),
  })
  return () => { throw err }
})()`,i;function iHn(){if(i!==void 0)return i;let e=Pit({__proto__:null},{codeGeneration:{strings:!1,wasm:!1}});Nqn(e);let t=c.runInContext(UWo,e);return k1e(e,{importModuleDynamically:t},"no scripts"),i=t,t}
export{xUe,Ren,Hra,$Wo,nUr,UWo,iHn};
