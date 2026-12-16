// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{fwn}from"./chunk-7rezsny7.js";import{Xh,V_}from"./chunk-kqyqnk48.js";import{Vt}from"./chunk-mzagynaj.js";import*as t from"vm";var u=`(() => {
  'use strict'
  Object.defineProperty(globalThis, 'pinned', { value: 0 })
  const isOwn = e => Object.getPrototypeOf(e) === TypeError.prototype
  let first = false
  let second = false
  let third = true
  try {
    Object.defineProperty(globalThis, 'pinned', { value: 1 })
  } catch (e) {
    first = isOwn(e)
  }
  try {
    class Base { constructor() { return globalThis } }
    class Derived extends Base { pinned = 1 }
    new Derived()
  } catch (e) {
    second = isOwn(e)
  }
  try {
    let receiver
    Object.defineProperty(globalThis, 'getter', { get() { receiver = this } })
    void globalThis.getter
    Object.preventExtensions(receiver)
    Object.defineProperty(globalThis, 'fresh', { value: 1 })
  } catch (e) {
    third = isOwn(e)
  }
  return first && second && third
})()`,h=`(pending, report) => {
  void (async () => {
    await pending
    await {
      then(resolve) {
        report(Object.getPrototypeOf(resolve) === Function.prototype)
        resolve()
      },
    }
  })()
}`,n;function W4t(){return n??=d(),n}function glr(e){return e!=="passed"&&!V_()}function U7a(){return n!==void 0}function d(){if(!Xh())return"not_bun";try{let{drainMicrotasks:e}=Vt("bun:jsc"),o=fwn({codeGeneration:{strings:!1,wasm:!1}}),r=t.runInContext(u,o)===!0,i,{promise:c,resolve:a}=Promise.withResolvers();t.runInContext(h,o)(c,(l)=>{i=l}),queueMicrotask(a),e();let s=i===!0;if(r&&s)return"passed";if(!r&&!s)return"both";return r?"thenable_after_await":"rejected_definitions"}catch(e){switch(typeof e==="object"&&e!==null&&"name"in e&&e.name){case"TypeError":return"threw_type_error";case"ReferenceError":return"threw_reference_error";case"SyntaxError":return"threw_syntax_error";case"RangeError":return"threw_range_error";default:return"threw_other"}}}
export{W4t,glr,U7a};
