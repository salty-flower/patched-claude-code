// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{yit,a$e,X6n}from"./chunk-366kcdb8.js";import{si}from"./chunk-ayr0ahk4.js";import{types as u}from"util";function s(){let{stack:e}=Error();if(typeof e!=="string"||Error.stackTraceLimit<8)return"unread";return e.includes("processTicksAndRejections")?"tick":"clean"}async function hBe(){await void 0;let e=s();while(e!=="clean")await si(),e=e==="tick"?s():"clean"}function QZt(e){hBe().then(e)}function a(e,t){if(s()==="clean")e(t);else QZt(()=>e(t))}function jna(e){if(!u.isPromise(e)||Object.getPrototypeOf(e)!==Promise.prototype)return e;return{__proto__:null,then:Object.setPrototypeOf((r,o)=>{e.then((n)=>a(r,n),(n)=>a(o,n))},null)}}function N1o(e){let t=((...args)=>{const value=import.meta.require(...args);return typeof args[0]==="string"&&args[0].endsWith(".embedded.txt")?value.default:value})("./chunk-p3c74j0z.js"),r;return t.full(e,(o)=>{for(let n of p(o))if(n?.type==="MemberExpression"&&n.object.type==="Super")r=Math.min(r??1/0,n.start)}),r}var j$r="Write this.x = value where x has no setter, or Reflect.set(Parent.prototype, 'x', value, this). In a static method, use Parent in place of Parent.prototype.";function p(e){switch(e.type){case"AssignmentExpression":case"AssignmentPattern":case"ForInStatement":case"ForOfStatement":return[e.left];case"UpdateExpression":case"RestElement":return[e.argument];case"UnaryExpression":return e.operator==="delete"?[e.argument]:[];case"ArrayPattern":return e.elements;case"ObjectPattern":return e.properties.map((t)=>t.type==="RestElement"?t.argument:t.value);default:return[]}}import*as c from"vm";var F1o=`(() => {
  const msg = 'import() is not available in this script.'
  const err = Object.freeze({
    __proto__: null,
    name: 'Error',
    message: msg,
    stack: 'Error: ' + msg,
    toString: Object.freeze(() => 'Error: ' + msg),
  })
  return () => { throw err }
})()`,i;function PRn(){if(i!==void 0)return i;let e=yit({__proto__:null},{codeGeneration:{strings:!1,wasm:!1}});X6n(e);let t=c.runInContext(F1o,e);return a$e(e,{importModuleDynamically:t},"no scripts"),i=t,t}
export{hBe,QZt,jna,N1o,j$r,F1o,PRn};
