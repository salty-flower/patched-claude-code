// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{k}from"./chunk-dw4qt6hy.js";import{ve}from"./chunk-jrabtc4a.js";import{S}from"./chunk-v1kyay09.js";import{_}from"./chunk-6h7haswc.js";import{WHt}from"./chunk-mr13p2gx.js";import{wKe}from"./chunk-0x0p1dj0.js";import{Ul}from"./chunk-x9aty54y.js";import{hq,LSn,a$e,HSn}from"./chunk-366kcdb8.js";import{cqr,crd}from"./chunk-e7v5b1rc.js";import{cS,kfn,aue,Efn,n6a,Usr}from"./chunk-dcvr4a6c.js";import{t4t,Vir}from"./chunk-xev8ygxx.js";import{RUo}from"./chunk-fdamtw1q.js";import{DUt,gUo,MZn,X0r,ZGl,DZn,J0r,kdt,hCn,gCn,Z0r,eHr,tHr,nHr,LUt,yUo,SUo,LWs,HUt,wUo,oHr,VQt,NZn,sHr,iHr,izl,sJi,bUo,aHr,kUo,lHr}from"./chunk-jy05zfzd.js";import{AN,Y3a}from"./chunk-67v5xdrb.js";import{cHr,_Cn}from"./chunk-zb16bk8s.js";import{sme,Ovt,ABt,gjo,vUr,aen,FRn,yjo}from"./chunk-c9vb10aj.js";import{QZt,jna,F1o,PRn}from"./chunk-2xm53zfs.js";import{e7e}from"./chunk-xkemjr45.js";import{e_}from"./chunk-tv2xjaa4.js";import{AsyncLocalStorage as ue}from"async_hooks";import{types as T}from"util";import*as B from"vm";function b(e,t,o){try{Object.defineProperty(e,t,{value:o,writable:!0,enumerable:!0,configurable:!0})}catch{throw new gCn(t)}}function I(e){Object.setPrototypeOf(e,null);try{delete e.constructor,delete e.prototype}catch{}return e}var ce=new Set(["message","name","stack","then","toJSON","toString","valueOf"]);function pe(e,t){let o=B.runInContext(F1o,e,{importModuleDynamically:t}),n=x(`(() => {
      // Capture intrinsics in closure NOW (literal-eval time, pre-user-code).
      // Global identifiers inside these function bodies resolve at CALL time
      // via globalThis \u2014 hardenVMIntrinsics freezes the String/Object
      // constructor OBJECTS but the globalThis bindings stay writable, so VM
      // code can reassign globalThis.String and a call-time lookup would use
      // it (same convention as createVMClone in vmHardening.ts). The
      // value-captured members below (Err/errorNames) are immune by
      // construction, and stringify and toStr call what is captured here.
      const _String = String, _keys = Object.keys,
            _defineProperty = Object.defineProperty, _isArray = Array.isArray,
            _Error = Error, _TypeError = TypeError, _parse = JSON.parse,
            _stringify = JSON.stringify, _apply = Reflect.apply,
            _Promise = Promise
      // Intrinsics for the rebuild* builders, captured for the same reason. The
      // builders read a source through these, a typed-array index or a descriptor:
      // never a named or symbol property by Get, its prototype or its iterator.
      const _Map = Map, _Set = Set, _RegExp = RegExp, _DataView = DataView,
            _ArrayBuffer = ArrayBuffer, _Uint8Array = Uint8Array, _Date = Date,
            _WeakMap = WeakMap, _WeakSet = WeakSet,
            _AggregateError = AggregateError, _isView = ArrayBuffer.isView,
            _min = Math.min, _gOPD = Object.getOwnPropertyDescriptor,
            _getProto = Object.getPrototypeOf, _ownKeys = Reflect.ownKeys
      const _getter = (proto, key) => _gOPD(proto, key).get
      const _TypedArrayProto = _getProto(Int8Array.prototype)
      // The length getter gives 0 for a detached or out-of-bounds view.
      const _taName = _getter(_TypedArrayProto, Symbol.toStringTag),
            _taLength = _getter(_TypedArrayProto, 'length')
      const _taCtors = { __proto__: null,
        Int8Array, Uint8Array, Uint8ClampedArray, Int16Array, Uint16Array,
        Int32Array, Uint32Array, Float32Array, Float64Array,
        BigInt64Array, BigUint64Array,
        ...(typeof Float16Array !== 'undefined' ? { Float16Array } : {}),
      }
      const _dvBuffer = _getter(DataView.prototype, 'buffer'),
            _dvByteOffset = _getter(DataView.prototype, 'byteOffset'),
            _dvByteLength = _getter(DataView.prototype, 'byteLength'),
            _abByteLength = _getter(ArrayBuffer.prototype, 'byteLength'),
            _dateGetTime = Date.prototype.getTime
      const _mapEntries = Map.prototype.entries,
            _mapSize = _getter(Map.prototype, 'size'),
            _mapIterNext = _getProto(new Map().entries()).next,
            _setValues = Set.prototype.values,
            _setSize = _getter(Set.prototype, 'size'),
            _setIterNext = _getProto(new Set().values()).next
      // Every built-in Error class this engine has, the same list the
      // intrinsics are frozen from (vmHardening.ts).
      const _SuppressedError = globalThis.SuppressedError
      const _errorClasses = [
        Error, EvalError, RangeError, ReferenceError, SyntaxError, TypeError,
        URIError, AggregateError, _SuppressedError,
      ].filter(C => typeof C === 'function')
      const _errorCtors = { __proto__: null }
      for (const C of _errorClasses) _errorCtors[C.name] = C
      // A copy that stopped at MAX_VM_ARRAY_LENGTH says so where the model
      // will read it: its true size, as an own property inspect prints.
      const _markTruncated = (out, size) => {
        if (size > ${e_}) {
          _defineProperty(out, 'truncatedFrom', { value: size, writable: true, enumerable: true, configurable: true })
        }
        return out
      }
      // RegExp.prototype.flags reads each flag by a property Get on the
      // instance, which an own accessor would intercept; the per-flag getters
      // read the slot. A flag this engine lacks is skipped.
      const _reSource = _getter(RegExp.prototype, 'source')
      const _reFlags = [
        ['d', 'hasIndices'], ['g', 'global'], ['i', 'ignoreCase'],
        ['m', 'multiline'], ['s', 'dotAll'], ['u', 'unicode'],
        ['v', 'unicodeSets'], ['y', 'sticky'],
      ].map(([ch, name]) => [ch, _gOPD(RegExp.prototype, name)?.get])
       .filter(([, get]) => get !== undefined)
      // At most MAX_VM_ARRAY_LENGTH results: a longer walk is host work the vm
      // timeout cannot interrupt.
      const _drain = (it, next) => {
        const out = []
        while (out.length < ${e_}) {
          const r = _apply(next, it, [])
          if (r.done) break
          out[out.length] = r.value
        }
        return out
      }
      const _errorProtos = new _Set(_errorClasses.map(C => C.prototype)), _setHas = Set.prototype.has
      const _isError = Error.isError ?? (() => false)
      // A read of one of these builds an Error's stack.
      const _stackKeys = { __proto__: null, line: 0, column: 0, originalLine: 0, originalColumn: 0, sourceURL: 0, stack: 0 }
      // Whether a read of o.name or o.message runs no getter or trap, and gives no object.
      const _readsQuietly = (o, key, hasTraps) => {
        for (let hops = 0; hops < 64; hops++) {
          if (o === null || _apply(_setHas, _errorProtos, [o])) return true
          if (hasTraps(o)) return false
          const d = _gOPD(o, key)
          if (d !== undefined) return 'value' in d && (d.value === null || (typeof d.value !== 'object' && typeof d.value !== 'function'))
          o = _getProto(o)
        }
        return false
      }
      // The error-message extractor for every catch in this literal but resolveDeep's
      // (also exported as errMsg). Read .message ONCE \u2014 a stateful accessor
      // can return a string to a typeof check and a hostile VM value to a
      // re-read, smuggling a non-string into {error} objects that cross to
      // the host. String() fallback via the captured intrinsic; never
      // throws ('<unprintable thrown value>' for poison getters), so a
      // throwing getter can't turn an {error} return into a raw rejection.
      const _errStr = (e) => {
        try {
          const m = e?.message
          return typeof m === 'string' ? m : _String(e)
        } catch {
          return '<unprintable thrown value>'
        }
      }
      // .stack under the same rules (exported as errStack): one read, a
      // string or nothing, never throws. A primitive, such as the string that refuses a script at its start,
      // has no stack. A read could only find what a script put on a prototype, a getter included.
      const _errStack = (e) => {
        try {
          const s = typeof e === 'object' || typeof e === 'function' ? e?.stack : ''
          return typeof s === 'string' ? s : ''
        } catch {
          return ''
        }
      }
      // MCP inner-call failures cross the realm boundary by NAME: the
      // host-side wrapper throws an error named MCP_INNER_TOOL_ERROR_NAME
      // (toolWrappers.ts, flag-gated), and this rebuilds it as a VM-realm
      // Error so the script's catch never holds a host-realm object (a host
      // Error would be a sandbox escape via e.constructor.constructor). Each
      // property is read ONCE and typeof-gated (stateful-accessor hygiene,
      // same as _errStr); only string primitives cross, and .detail is
      // re-parsed from JSON with VM-realm _parse so the object is VM-owned.
      const _throwMcpVM = (e) => {
        const err = new _Error(_errStr(e))
        _defineProperty(err, 'name', { value: '${kdt}', configurable: true, writable: true })
        const t = e?.toolName
        if (typeof t === 'string') {
          _defineProperty(err, 'toolName', { value: t, enumerable: true, configurable: true, writable: true })
        }
        const m = e?.error
        _defineProperty(err, 'error', { value: typeof m === 'string' ? m : _errStr(e), enumerable: true, configurable: true, writable: true })
        const d = e?.detailJson
        if (typeof d === 'string') {
          try {
            _defineProperty(err, 'detail', { value: _parse(d), enumerable: true, configurable: true, writable: true })
          } catch {}
          // Also stamp detailJson (non-enumerable plumbing) so the rebuilt
          // error round-trips through a SECOND _throwMcpVM: a helper whose
          // tool is an MCP tool (an SDK MCP server may register one under a
          // bare name such as Read) re-enters wrap()'s catch with the
          // rebuilt error (rejections propagate by identity), and without
          // this the second pass reads e?.detailJson === undefined and
          // silently drops .detail, breaking the advertised e.detail
          // contract on the nested path.
          try {
            _defineProperty(err, 'detailJson', { value: d, enumerable: false, configurable: true, writable: true })
          } catch {}
        }
        throw err
      }
      // ScriptOverError crosses by name too, with its message only.
      const _throwScriptOverVM = (e) => {
        const err = new _Error(_errStr(e))
        _defineProperty(err, 'name', { value: '${_Cn}', configurable: true, writable: true })
        throw err
      }
      // A VM promise that settles with what call() returns. VM code never awaits
      // a host promise: on engines with the bug, the next thenable awaited after
      // one gets a host-realm resolving function. Promise.resolve does not help.
      // The call runs in the executor so a stack overflow on entry comes before
      // any host work. A throw and a rejection reach wrap's catch as before.
      const _viaVM = (call) => new _Promise((resolve, reject) => {
        const returned = call()
        const then = returned !== null && typeof returned === 'object' ? returned.then : undefined
        if (typeof then === 'function') _apply(then, returned, [resolve, reject])
        else resolve(returned)
      })
      return {
      arr: () => [],
      obj: () => ({}),
      parseJson: (text) => _parse(text),
      guardLists: ${X0r},
      // toString gives the JSON back, so that JSON.parse(value) works as it did
      // on the text. A member named toString stays the data it is.
      parseJsonPrintedAsJson: (text) => {
        const value = _parse(text)
        if (value !== null && typeof value === 'object' && _gOPD(value, 'toString') === undefined) {
          _defineProperty(value, 'toString', {
            value: function toString() {
              'use strict'
              try { const str = _stringify(value); return str } catch { return '[object Object]' }
            },
            writable: true,
            configurable: true,
            enumerable: false,
          })
        }
        return value
      },
      stringifyShowing: (v, shown) => {
        'use strict'
        const str = _stringify(v, (_key, member) => { const text = shown(member); return text ?? member }, 2)
        return str
      },
      wrap: (hostFn, cloneFn, sanitizeFn) => (...args) => {
        // tool() means tool({}), as for a direct call. An explicit undefined is passed on,
        // and the tool's schema refuses it: it is usually a value the script failed to set.
        const input = args.length === 0 ? {} : args[0]
        const p = (async () => {
          // INTAKE sanitize, VM-side (\uD83D\uDEE1\uFE0F HIGH, \xA710.5.12): hostFn's input is
          // otherwise a live VM reference whose get/ownKeys traps would
          // receive HOST-realm argArrays when host code (zod parse, the
          // consent param walk) reads it on V8. The walk runs here in the
          // VM, so traps only ever see VM-realm arguments; hostFn receives
          // inert data-property containers, or text (toolInputOf).
          try { return cloneFn(await _viaVM(() => hostFn(sanitizeFn ? sanitizeFn(input) : input))) }
          catch (e) {
            // Read .name ONCE (stateful-accessor hygiene, as _errStr).
            const n = e?.name
            if (n === '${kdt}') _throwMcpVM(e)
            if (n === '${_Cn}') _throwScriptOverVM(e)
            // A call refused for its arguments (unwritableArguments.ts) also
            // crosses by name. Only the message, a string, goes into the
            // VM-realm error that the script catches.
            if (n === '${tHr}') throw new _TypeError(_errStr(e))
            return { error: _errStr(e) }
          }
        })()
        // With the stack nearly full, p.catch() can itself overflow. p must
        // still be returned, or nothing can handle its rejection. The catch {}
        // stays empty: even reading the error there can overflow again.
        try { p.catch(() => {}) } catch {}
        return p
      },
      wrapN: (hostFn, cloneFn, sanitizeFn) => (...args) => {
        const p = (async () => {
          // Same intake sanitize as wrap, per positional arg.
          try { return cloneFn(await _viaVM(() => hostFn(...(sanitizeFn ? args.map(a => sanitizeFn(a)) : args)))) }
          catch (e) {
            // Read .name ONCE (stateful-accessor hygiene, as _errStr).
            const n = e?.name
            if (n === '${kdt}') _throwMcpVM(e)
            if (n === '${_Cn}') _throwScriptOverVM(e)
            return { error: _errStr(e) }
          }
        })()
        try { p.catch(() => {}) } catch {}
        return p
      },
      resolveDeep: async (v, cloneFn, hasTraps) => {
        // Nothing here runs a script's code (a getter, a trap, a then() of its own), and it never rejects.
        const quiet = (o) => o !== null && (typeof o === 'object' || typeof o === 'function') && !hasTraps(o)
        const own = (o, k) => { const d = quiet(o) ? _gOPD(o, k) : undefined; return d !== undefined && 'value' in d ? d.value : undefined }
        // Whether an await of it runs none.
        const isPlainPromise = (o) => quiet(o) && _getProto(o) === _Promise.prototype &&
          _gOPD(o, 'then') === undefined && _gOPD(o, 'constructor') === undefined
        // The message text, or a $ result's. Else the thrown object, which must then go through cloneFn, if its message is
        // its own data or can be read with no script code. Other objects and functions get fixed words.
        const errorOf = (e) => {
          const reads = quiet(e) && _readsQuietly(e, 'message', hasTraps)
          const m = reads ? e.message : own(e, 'message')
          if (typeof m === 'string') return m
          const output = own(e, '${DZn}')
          const code = own(e, 'exitCode')
          if (typeof output === 'string' && typeof own(e, 'stdout') === 'string' && (typeof code === 'number' || code === null)) return output
          if (typeof e === 'object' && (reads || m !== undefined)) return e
          return e !== null && (typeof e === 'object' || typeof e === 'function') ? '<unprintable thrown value>' : _String(e)
        }
        // SECURITY: scripts read a failure's error as text, so only a copy for the host gets a thrown object.
        const wordsOf = (e) => { const error = errorOf(e); return typeof error === 'string' ? error : '<unprintable thrown value>' }
        const copiedErrorOf = (e) => { try { return cloneFn(errorOf(e)) } catch { return '<unprintable thrown value>' } }
        // This catch's {error} value does not go through cloneFn as a whole,
        // so each member MUST be a primitive or cloneFn's copy, keeping raw
        // VM objects from crossing the boundary by identity. This exit IS reachable
        // for MCP rejections: a script ENDING on an unawaited MCP call
        // (e.g. last expression \`o.x = mcp__server__tool({})\`) returns the
        // pending promise inside the transpiler envelope, awaitVM unwraps
        // only the IIFE promise down to the envelope (null-proto, no
        // .then), and the inner promise first settles here. Mirror the
        // per-key marker so the failure value is never a bare
        // success-shaped {error} \u2014 but unlike the per-key catch below,
        // without e.detail. For a real MCP failure the raw body text is
        // already in the error string; consumers can parse it. (The
        // marker itself is normal-proto, matching the per-key marker it
        // mirrors \u2014 null-proto bought nothing here: the VM's
        // Object.prototype is frozen by hardenVMIntrinsics, and the host
        // .then-probes only the envelope, never the inner value. Note
        // util.inspect still prefixes BOTH markers' tool_result
        // renderings \u2014 the frozen intrinsics accessorize
        // Object.prototype.constructor, defeating inspect's plain-object
        // fast path regardless of prototype; the realm-safe fix would be
        // a host-side rebuild of this value, deliberately
        // not added at this boundary.)
        // One await either way: how long leftover code's calls count as the script's depends on it.
        try { if (isPlainPromise(v)) v = await v; else await undefined } catch (e) {
          if (own(e, 'name') === '${kdt}') {
            const failure = { error: wordsOf(e), mcpToolError: true }
            const t = own(e, 'toolName')
            if (typeof t === 'string') {
              _defineProperty(failure, 'toolName', { value: t, writable: true, enumerable: true, configurable: true })
            }
            return {__proto__: null, v: { ...failure, error: copiedErrorOf(e) }}
          }
          return {__proto__: null, v: { error: copiedErrorOf(e) }}
        }
        const shown = []
        const set = (o, k, value) => _defineProperty(o, k, { __proto__: null, value, writable: true, enumerable: true, configurable: true })
        // Not a view: listing a typed array's keys costs one string per element.
        if (typeof v === 'object' && quiet(v) && !_isError(v) && !_isArray(v) && !_isView(v)) {
          try {
            for (const k of _keys(v)) {
              const val = own(v, k)
              if (!isPlainPromise(val)) continue
              let value
              try { value = await val } catch (e) {
                // o.*-assigned promises are awaited only here, at return
                // time \u2014 there is no script left to throw into, so a
                // rejected MCP call can't keep the throw contract on this
                // path. Second-best: carry the marker + toolName so the
                // failure value is discriminable from data (a bare {error}
                // is exactly the success-shaped value the MCP throw
                // contract exists to eliminate).
                value = { error: wordsOf(e) }
                if (own(e, 'name') === '${kdt}') {
                  value = { error: value.error, mcpToolError: true }
                  const t = own(e, 'toolName')
                  if (typeof t === 'string') {
                    _defineProperty(value, 'toolName', { value: t, writable: true, enumerable: true, configurable: true })
                  }
                  // _throwMcpVM's error carries .detail already parsed (VM-realm).
                  const d = own(e, 'detail')
                  if (d !== null && typeof d === 'object') {
                    _defineProperty(value, 'detail', { value: d, writable: true, enumerable: true, configurable: true })
                  }
                }
                if (typeof errorOf(e) !== 'string') set(shown, shown.length, [value, e])
              }
              // The script may still be running: what it put there during the wait stays.
              if (own(v, k) !== val) continue
              _defineProperty(v, k, { value, writable: true, enumerable: true, configurable: true })
            }
          } catch {}
        }
        try {
          const copy = cloneFn(v)
          for (let i = 0; i < shown.length; i++) {
            // cloneFn keeps one record of its copies, so this finds the failure inside \`copy\` if it is there.
            // A copy that fails leaves half-made ones in that record, so the rest keep the fixed words.
            try {
              const member = cloneFn(shown[i][0])
              if (own(member, 'error') === '<unprintable thrown value>') set(member, 'error', cloneFn(errorOf(shown[i][1])))
            } catch { break }
          }
          return {__proto__: null, v: copy}
        } catch { return {__proto__: null, v: undefined} }
      },
      // In an envelope, so that a returned value's then is not read again. The first await keeps the count of awaits.
      awaitVM: async (v) => { await undefined; return {__proto__: null, v: await v} },
      // ENTRY trampoline for every host function VM code can call through
      // Sealers.fn. Invariant: VM code only ever [[Call]]s this VM-realm
      // arrow, never hostFn itself, so an engine error raised on entering the
      // callee (stack exhaustion) is created in THIS realm; and whatever
      // hostFn throws \u2014 a host DOMException from atob, a VMContextPoisonedError,
      // a throwVM Error, or an engine RangeError raised inside the host frame \u2014
      // is caught HERE and rebuilt as a VM Error from a primitive string. The
      // catch runs no host code: _errStr reads .message VM-side (a host-side
      // read would hand a Proxy trap a host-realm args array, \xA710.5.12 \u2014
      // pinned by the poison-proxy suite in vmContextEscape.test.ts) and
      // _apply/_Error are the captured intrinsics, so a secondary failure
      // inside the catch is VM-realm too. Ordinary (non-null-proto) arrow: its
      // constructor chain is this realm's Function, like wrap()'s products.
      // (wrap/wrapN/resolveDeep above enter their host functions directly,
      // inside VM-side try/catch blocks whose catch yields only VM-realm
      // values; the thrown host value never reaches the script there either.)
      sealFn: (hostFn) => (...args) => {
        try { return _apply(hostFn, undefined, args) }
        catch (e) { throw new _Error(_errStr(e)) }
      },
      // Capped index copy into a fresh array of the same kind; an index read on
      // a typed array reaches no accessor and no prototype. undefined for a
      // kind this literal does not know.
      rebuildTypedArray: (v) => {
        const C = _taCtors[_apply(_taName, v, [])]
        if (C === undefined) return undefined
        const length = _apply(_taLength, v, [])
        const n = _min(length, ${e_})
        const out = new C(n)
        for (let i = 0; i < n; i++) out[i] = v[i]
        return _markTruncated(out, length)
      },
      // A DataView's ArrayBuffer sits in an internal slot, not a property, and
      // host inspect prints it: copy the bytes (capped) into a fresh buffer.
      // byteLength throws for a detached buffer.
      rebuildDataView: (v) => {
        const length = _apply(_dvByteLength, v, [])
        const n = _min(length, ${e_})
        const src = new _Uint8Array(_apply(_dvBuffer, v, []), _apply(_dvByteOffset, v, []), n)
        const buf = new _ArrayBuffer(n)
        const dst = new _Uint8Array(buf)
        for (let i = 0; i < n; i++) dst[i] = src[i]
        return _markTruncated(new _DataView(buf), length)
      },
      // As rebuildDataView. A detached buffer has length 0, and a Uint8Array
      // over it throws.
      rebuildArrayBuffer: (v) => {
        const length = _apply(_abByteLength, v, [])
        const n = _min(length, ${e_})
        const src = new _Uint8Array(v, 0, n)
        const buf = new _ArrayBuffer(n)
        const dst = new _Uint8Array(buf)
        for (let i = 0; i < n; i++) dst[i] = src[i]
        return _markTruncated(buf, length)
      },
      rebuildDate: (v) => new _Date(_apply(_dateGetTime, v, [])),
      // Host inspect prints "<items unknown>" for either, so an empty one
      // renders as the script's did.
      weakMapNew: () => new _WeakMap(),
      weakSetNew: () => new _WeakSet(),
      // Rebuilt from its slots, flag by flag (see _reFlags). lastIndex is always
      // an own data property, so the descriptor read finds it.
      rebuildRegExp: (v) => {
        let flags = ''
        for (let i = 0; i < _reFlags.length; i++) {
          if (_apply(_reFlags[i][1], v, [])) flags += _reFlags[i][0]
        }
        const out = new _RegExp(_apply(_reSource, v, []), flags)
        const last = _gOPD(v, 'lastIndex')
        if (last !== undefined && typeof last.value === 'number') out.lastIndex = last.value
        return out
      },
      // A fresh Error of the source's class, from primitives. stack is always
      // overwritten: the engine's own names this builder's frames. Listing the
      // keys last fills in the lazy properties here (see readError).
      rebuildError: (className, message, name, stack) => {
        const C = _errorCtors[className] ?? _Error
        const out = C === _AggregateError
          ? new C([], message)
          : C === _SuppressedError
            ? new C(undefined, undefined, message)
            : new C(message)
        if (typeof name === 'string' && name !== (className ?? 'Error')) {
          _defineProperty(out, 'name', { value: name, writable: true, configurable: true })
        }
        _defineProperty(out, 'stack', {
          value: typeof stack === 'string' ? stack : undefined,
          writable: true, configurable: true,
        })
        _ownKeys(out)
        return out
      },
      // What the host needs of a script's Error, read here and not from a host
      // frame. JavaScriptCore builds an Error's own stack on the first listing of
      // its keys or read of its stack, and reads name and message as text to do it.
      // Where that would run script code, it lists only enumerable keys and takes no stack. Under V8 the stack
      // is formatted in the frame that first reads it, so the reads are here too.
      // Lists the keys first, then takes message, name and
      // stack as text (a string as it is; a number, boolean or bigint coerced;
      // anything else undefined) and at most MAX_VM_ARRAY_LENGTH string keys.
      // undefined if any of it throws.
      readError: (e, hasTraps) => {
        try {
          const isQuiet = _readsQuietly(e, 'name', hasTraps) && _readsQuietly(e, 'message', hasTraps)
          if (isQuiet) _ownKeys(e)
          const text = (key) => {
            const d = _gOPD(e, key)
            const value = d !== undefined && 'value' in d ? d.value : undefined
            const kind = typeof value
            return kind === 'string' ? value
              : kind === 'number' || kind === 'boolean' || kind === 'bigint' ? _String(value)
              : undefined
          }
          const read = { __proto__: null, message: text('message'), name: text('name'), stack: isQuiet ? text('stack') : undefined, keys: [] }
          const all = isQuiet ? _ownKeys(e) : _keys(e)
          for (let i = 0; i < all.length && read.keys.length < ${e_}; i++) {
            if (typeof all[i] === 'string' && (isQuiet || !(all[i] in _stackKeys))) read.keys[read.keys.length] = all[i]
          }
          return read
        } catch { return undefined }
      },
      // What the model reads where a value could not be copied. Plain words,
      // fixed and short, made here.
      promiseWords: '[a promise that was not awaited: add await to get its value]',
      droppedWords: (what) => '[' + what + ' that could not be copied out of the script]',
      mapEntries: (m) => _drain(_apply(_mapEntries, m, []), _mapIterNext),
      setValues: (s) => _drain(_apply(_setValues, s, []), _setIterNext),
      mapNew: (m) => _markTruncated(new _Map(), _apply(_mapSize, m, [])),
      setNew: (s) => _markTruncated(new _Set(), _apply(_setSize, s, [])),
      // Error prototype to class name: no property of the source is read for it.
      errorNames: new _Map(_errorClasses.map(C => [C.prototype, C.name])),
      // Bare, unlike the two below: it only gets primitive strings, so it runs no script code.
      Err: Error,
      // VM frames around the intrinsics: see Sealers.toStr. Strict, so a script's
      // method never gets one as .caller. No tail call: it would drop the frame.
      stringify: (v, r, sp) => { 'use strict'; const str = _stringify(v, r, sp); return str },
      toStr: (v) => { 'use strict'; const str = _String(v); return str },
      errMsg: _errStr,
      errStack: _errStack,
      }
    })()`,e,o);Object.values(n).forEach(hq);let a=x(nHr(),e,o);function d(r){let i;try{i=n.errMsg(r)}catch{return"<unprintable thrown value>"}return typeof i==="string"?i:"<unprintable thrown value>"}function h(r){let i;try{i=n.errStack(r)}catch{return""}return typeof i==="string"?i:""}let l=new WeakMap,f=!1,g={object:Object.getPrototypeOf(n.obj()),array:Object.getPrototypeOf(n.arr())};function P(r){let i=r!==null&&typeof r==="object"?l.get(r):void 0;try{return i!==void 0&&ZGl(r,2*i,g)?n.stringify(r):void 0}catch{return}}function R(r){if(!f)return n.stringify(r,null,2);let i=new Map,u=(m)=>{if(m===null||typeof m!=="object")return;if(l.has(m)&&!i.has(m))i.set(m,P(m));return i.get(m)};return u(r)??n.stringifyShowing(r,n.sealFn(I(u)))}class C extends WeakMap{get(r){let i=super.get(r);if(i!==void 0)return i;let u=P(r);if(u!==void 0)this.set(r,u);return u}}function y(r,i=new WeakMap){if(typeof r==="function")return;if(r===null||typeof r!=="object")return r;if(Ul(r))return;let u=DUt(r);if(u!==void 0){if(!gUo(r)){let M=n.parseJson(u);return MZn(r)?n.guardLists(M):M}let p=n.parseJsonPrintedAsJson(u);return l.set(p,u.length),f=!0,p}let m=i.get(r);if(m!==void 0)return m;if(T.isPromise(r))return n.promiseWords;let A=T.isTypedArray(r)?n.rebuildTypedArray:T.isDataView(r)?n.rebuildDataView:T.isArrayBuffer(r)?n.rebuildArrayBuffer:T.isRegExp(r)?n.rebuildRegExp:T.isDate(r)?n.rebuildDate:T.isWeakMap(r)?n.weakMapNew:T.isWeakSet(r)?n.weakSetNew:void 0;if(A!==void 0){let p;try{p=A(r)}catch{p=void 0}if(p===void 0)return s(v(r));return i.set(r,p),p}if(T.isMap(r))return V(r,i);if(T.isSet(r))return W(r,i);if(T.isNativeError(r))return le(r,i);if(Array.isArray(r)){let p=n.arr();i.set(r,p);let M=Number.isSafeInteger(r.length)?r.length:0,U=Math.min(M,e_);for(let j=0;j<U;j++){let N=Object.getOwnPropertyDescriptor(r,j);p[j]=y(N&&"value"in N?N.value:void 0,i)}return p.length=M,MZn(r)?n.guardLists(p):p}let E=n.obj();i.set(r,E);for(let p of Object.keys(r)){let M=Object.getOwnPropertyDescriptor(r,p);Object.defineProperty(E,p,{value:y(M&&"value"in M?M.value:void 0,i),writable:!0,enumerable:!0,configurable:!0})}return MZn(r)?n.guardLists(E):E}let O=y,w=new Set;function s(r){let i=n.droppedWords(r);return w.add(i),i}function c(r,i){if(r===void 0&&i!==void 0)return!1;return!(typeof r==="string"&&r!==i&&w.has(r))}function v(r){return T.isTypedArray(r)?"a typed array":T.isDataView(r)?"a DataView":T.isArrayBuffer(r)?"an ArrayBuffer":T.isRegExp(r)?"a RegExp":T.isDate(r)?"a Date":"a value"}function V(r,i){let u;try{u=n.mapEntries(r)}catch{return s("a Map")}let m=n.mapNew(r);i.set(r,m);let A=u.length;for(let E=0;E<A;E++){let p=u[E],M=y(p[0],i);if(!c(M,p[0]))continue;Map.prototype.set.call(m,M,y(p[1],i))}return m}function W(r,i){let u;try{u=n.setValues(r)}catch{return s("a Set")}let m=n.setNew(r);i.set(r,m);let A=u.length;for(let E=0;E<A;E++){let p=y(u[E],i);if(!c(p,u[E]))continue;Set.prototype.add.call(m,p)}return m}let J=n.sealFn(I((r)=>Ul(r)));function le(r,i){let u=n.readError(r,J);if(u===void 0)return s("an Error");let{message:m,name:A,stack:E}=u,p;try{p=n.rebuildError(n.errorNames.get(Object.getPrototypeOf(r)),typeof m==="string"?m:"",typeof A==="string"?A:void 0,typeof E==="string"?E:void 0)}catch{return s("an Error")}i.set(r,p);let M=u.keys,U=Math.min(M.length,e_);for(let j=0;j<U;j++){let N=M[j];if(typeof N!=="string"||ce.has(N))continue;let L=Object.getOwnPropertyDescriptor(r,N);if(L===void 0||!("value"in L))continue;let K=y(L.value,i);if(K===void 0&&L.value!==void 0)continue;Object.defineProperty(p,N,{value:K,writable:!0,enumerable:L.enumerable===!0,configurable:!0})}return p}return{fn:(r)=>n.sealFn(I((...i)=>r(...i))),clone:y,throwVM:(r)=>{throw new n.Err(r)},rejectImport:o,stringify:n.stringify,stringifyForLog:R,toStr:n.toStr,errMsg:d,errStack:h,asyncData:(r)=>{let i=I((u)=>jna(r(HSn(u))));return n.wrap(i,O,a)},asyncDataN:(r)=>{let i=I((...u)=>jna(r(...u)));return n.wrapN(i,O)},resolveDeep:(r)=>{let i=new C;return n.resolveDeep(r,(u)=>y(u,i),J)},awaitVM:n.awaitVM}}function G(e,t){let o=Object.getOwnPropertyDescriptor(e,t);return o&&"value"in o?o.value:void 0}function de(e,t){return t.map((o)=>{if(typeof o==="string")return o;try{return e.stringifyForLog(o)}catch{return e.toStr(o)}}).join(" ")}var Y="REPL: calls were not made, because too many were started at once for the time or memory that one turn may take. Await some of the calls before making more.";function D(e,t,o=""){wKe();let{shared:n}=e;if(n.heldCalls>=wUo)throw Error(oHr);return n.heldCalls++,Promise.resolve().then(()=>{let a=n.turns.count;if(n.startingInARow?.turn!==a)n.startingInARow=new sJi(a);let d=n.startingInARow;if(--n.heldCalls===0)n.startingInARow=void 0;if(d.isPastItsLimits()){if(!d.wasCut)d.wasCut=!0,e.console.warn(Y);throw new hCn(o,Y)}return t(e)})}function q(e,t){return wKe(),t(e)}function Q(e,t,o){let n=VQt()[o],a=NZn(n),d=n.mode==="async"?D:Object.hasOwn(LWs,o)||o==="clearTimer"?(l,f)=>f(l):q,h=(...l)=>{let f={};for(let g=0;g<a.length;g++)f[a[g].name]=fe(e,a[g],l[g]);return d(t(),(g)=>HUt[o](g,f))};switch(n.mode){case"async":return e.asyncDataN(h);case"sync":return e.fn((...l)=>{let f=h(...l);return typeof f==="object"||typeof f==="function"?e.clone(f):f});case"notify":return e.fn((...l)=>void h(...l))}}function fe(e,{type:t,optional:o},n){switch(t){case"string":return o&&n===void 0?void 0:e.toStr(n);case"number":return typeof n==="number"?n:void 0;case"boolean":return n===!0;case"any":throw Error("REPL: internal error: no op that this VM is handed takes such an argument.")}}function X({vmContext:e,vmGlobal:t,sealers:o,current:n,timers:a,mayLeaveUnquoted:d},h){let l=(s)=>Q(o,n,s),f=(s)=>o.fn((...c)=>{let v=n();if(v.console.late!==void 0)wKe();s(v,de(o,c))}),g=(s)=>f((c,v)=>HUt.console(c,{level:s,line:v})),P=f((s,c)=>HUt.log(s,{line:c})),R=f((s,c)=>HUt.consoleToRing(s,{line:c})),C=x("({ __proto__: null })",e,o.rejectImport);b(e,"console",Object.assign(C,cS()?{log:R,info:R,debug:R,error:R,warn:R,tail:l("consoleTail"),buffer:l("consoleBuffer"),dropped:l("consoleDropped")}:{log:P,info:g("info"),debug:g("debug"),error:g("error"),warn:g("warn")})),b(e,"log",P),b(e,"self",t);for(let s of h){if(s==="NaN"||s==="Infinity"||s==="undefined")continue;b(e,s,o.asyncData((c)=>D(n(),(v)=>v.callToolAsSent(s,c),s)))}b(e,"searchTools",o.asyncDataN((s,c)=>{let v={query:typeof s==="string"?s:void 0,typeOf:typeof s,max:typeof c==="number"?c:void 0};return D(n(),(V)=>HUt.searchTools(V,v))})),b(e,"describeTool",o.asyncDataN((s)=>{let c={name:typeof s==="string"?s:void 0,typeOf:typeof s};return D(n(),(v)=>HUt.describeTool(v,c))}));let y=x('(f) => { "use strict"; try { if (typeof f === "function") f() } catch {} }',e,o.rejectImport),O=(s,c,v,V)=>typeof s!=="function"?0:q(n(),(W)=>a.arm(W,typeof c==="number"?c:void 0,v,()=>y(s),V===void 0?void 0:()=>QZt(()=>y(V))));b(e,"setTimeout",o.fn((s,c)=>O(s,c,!1))),b(e,"clearTimeout",l("clearTimer")),b(e,"setInterval",o.fn((s,c)=>O(s,c,!0))),b(e,"clearInterval",l("clearTimer")),b(e,"atob",l("atob")),b(e,"btoa",l("btoa"));let w=J0r();try{he(e,o,l,d,w,o.fn((s,c,v)=>void O(s,c,!1,v)))}catch(s){if(Z0r(s))throw s;throw new gCn("(script globals)")}}function he(e,t,o,n,a,d){let l=x(a,e,t.rejectImport)(o("sh"),DZn,SUo(),o("notePartialOutput"),n,o("placeCheckIsOff"),o("noteRefusedValue"));b(e,"$",l.$),b(e,"preview",l.preview);let g=x(eHr,e,t.rejectImport)(o("readFile"),o("writeFile"),o("editOnce"),o("note"),o("noteMissedEdit"),d);for(let C of["edit","write","file","sleep"])b(e,C,g[C]);let R=x(sHr,e,t.rejectImport)(o("running"),o("abort"),o("toolNames"),o("hasTool"));b(e,"running",R.running),b(e,"tools",R.tools)}function Z(e,t,o){return e.currentCall.run(t,()=>e.sealers.resolveDeep(o))}function ee(e){if(Vir(t4t()))throw Error("The REPL tool cannot run scripts in this session: the JavaScript engine under Claude Code failed Code Mode's engine check. Run Claude Code with the repository's pinned Bun (node_modules/.bin/bun) or use a staff build.");let t=new bUo,o=new ue,n=PRn(),a=LSn({codeGeneration:{strings:!1,wasm:!1},importModuleDynamically:n}),d=pe(a,n);cqr(x("Promise.prototype",a,d.rejectImport)),x(`Promise.prototype.toString = function () {
      throw new TypeError(${_(RUo)})
    }`,a,d.rejectImport);let h=d.clone({left:0,rest:0,budget:0,deadline:0,bound:0,leftoverBound:1/0,stride:1,lastClock:0,stopped:!1,clockStops:0,budgetStopped:!1,budgetStops:0,memoryReadAt:0,memoryWasRead:!1,memoryStopped:!1,memoryStops:0}),l=LUt.outside(t),f=()=>o.getStore()??l;ye(a,h,d,f,t.isOverMemory),t.turns.onStart=(w,s)=>ge(h,w,s);let g=x(`const ${ABt} = { __proto__: null }; ${ABt}`,a,d.rejectImport),P=we(a,d,f);me(a,d),a$e(a,{importModuleDynamically:d.rejectImport});let R=x("globalThis",a,d.rejectImport);for(let w of yUo(e))t.toolNames.add(w.name);let C=new Map;for(let w of Object.getOwnPropertyNames(a))if(w!=="console"&&w!=="NaN")C.set(w,G(a,w));let y={shared:t,vmContext:a,vmGlobal:R,steps:h,currentCall:o,base:l,current:f,sealers:d,timers:t.timers,clearAllTimers:()=>t.timers.clearAll(),endCall:(w,s)=>w.end(s),mayLeaveUnquoted:P,scriptGlobalNames:()=>{let w=t.unset.maybeUnset();return t.unset.oldestFirst(Object.getOwnPropertyNames(a).filter((s)=>{let c=G(a,s);return y.isGlobalName(s)?C.has(s)&&!t.toolNames.has(s)&&C.get(s)!==c:c!==void 0||!w.has(s)}))},isGlobalName:(w)=>O.has(w)||t.toolNames.has(w),reached:g,unclassifiedCode:t.unclassifiedCode,verdictOrder:t.verdictOrder,scriptChecks:t.scriptChecks,carriedMarkers:t.carriedMarkers,fieldsLine:t.fieldsLine,outstanding:t.outstanding};X(y,t.toolNames);let O=new Set(Object.getOwnPropertyNames(a));return y}function te(e,t,o,n,a,d,h,l,f,g,P,R,C){let y=LUt.enter(e.shared,{tools:t,toolUseContext:o,canUseTool:n,parentMessage:a,lane:d,onProgress:h,onInnerResultCommitted:l,selfEvalId:f,onHostWait:g,stopSignal:P,scriptCheck:R,verdictPlace:C});return X(e,Object.keys(y.toolWrappers)),y}function me(e,t){x(`'use strict';
    (() => {
      const rewrites = ${_(yjo)}
      // Every built-in the shim uses is read now, before any script runs. A
      // script can replace a global (Reflect, say), and a shim that read it
      // at call time would hand the replacement a built-in.
      const { apply, defineProperty } = Reflect
      const builtinToString = Function.prototype.toString
      const { endsWith, indexOf, replaceAll, slice, split } = String.prototype
      const { parse } = JSON
      // A bound or native function has no steps, and a script can choose its name.
      const ownText = apply(builtinToString, builtinToString, [])
      const nativeBody = ownText.slice(ownText.indexOf('() {'))
      // The comments of asWritten.ts: the last is the function's own, and the others fill it in.
      const writtenText = text => {
        const pieces = apply(split, text, [${_(aen)}])
        if (pieces.length < 2 || !(apply(endsWith, text, ['*/}']) || apply(endsWith, text, ['*/)']))) {
          return undefined
        }
        const lists = { __proto__: null }
        let own
        for (let i = 1; i < pieces.length; i++) {
          own = parse('[' + apply(slice, pieces[i], [0, apply(indexOf, pieces[i], ['*/'])]))
          lists[own[0]] = own
        }
        const joined = list => {
          let out = ''
          for (let i = 1; i < list.length; i++) {
            out += i % 2 === 1 ? list[i] : joined(lists[list[i]])
          }
          return out
        }
        return joined(own)
      }
      const printing = {
        toString() {
          if (this === printing.toString) {
            return apply(builtinToString, builtinToString, [])
          }
          let text = apply(builtinToString, this, [])
          if (apply(endsWith, text, [nativeBody])) {
            return text
          }
          const written = writtenText(text)
          if (written !== undefined) {
            return written
          }
          for (let i = 0; i < rewrites.length; i++) {
            text = apply(replaceAll, text, rewrites[i])
          }
          return text
        },
      }
      defineProperty(printing.toString, 'name', { value: builtinToString.name, configurable: true })
      defineProperty(printing.toString, 'length', { value: builtinToString.length, configurable: true })
      defineProperty(Function.prototype, 'toString', {
        value: printing.toString,
        writable: true,
        enumerable: false,
        configurable: true,
      })
    })()`,e,t.rejectImport)}function ge(e,t,o){ne(e);let n=F.get(e);if(n!==void 0)n.owner=new WeakRef(t);if(z(e,t),o==="resume")return;e.budget=t.stepBudget,e.rest=t.stepBudget,e.budgetStopped=!1,e.left=0}var F=new WeakMap;function z(e,t){e.leftoverBound=t?.isOver===!0?Usr():1/0,F.get(e)?.start(aue())}function re(e,t){if(t.ended)return;let o=setInterval((n)=>{try{z(n)}catch{}},n6a(),e.steps);o.unref?.(),t.whenEnded(clearInterval.bind(void 0,o))}function ne(e){let t=F.get(e)?.owner?.deref();if(t!==void 0)t.clockStops+=e.clockStops,t.budgetStops+=e.budgetStops,t.memoryStops+=e.memoryStops;e.clockStops=0,e.budgetStops=0,e.memoryStops=0}function oe(e,t){return ne(e.steps),{clock:t.clockStops,budget:t.budgetStops,memory:t.memoryStops}}function ye(e,t,o,n,a){let d=`${sme}Counter`,h=o.clone({isLeftover:void 0,steps:void 0,markStop:void 0,checkMemory:void 0,start:void 0});if(h.checkMemory=o.fn((l)=>a(l===!0)),h.steps=t,h.markStop=o.fn(crd),h.isLeftover=o.fn(()=>n().isOver),b(e,d,h),x(`'use strict';
    const ${sme} = (() => { try { return ((carried) => {
      const steps = carried.steps
      const markStop = carried.markStop
      const checkMemory = carried.checkMemory
      const BuiltinRangeError = RangeError
      const clock = Date.now
      const isLeftover = carried.isLeftover
      let leftoverDeadline = Infinity
      let leftoverSeen = false
      // markStop is the host's: whatever it throws ends in this catch and
      // never reaches script code (REVIEW.md, REPLTOOL-07). The stop,
      // unmarked, is still thrown.
      const stop = (message) => {
        const error = new BuiltinRangeError(message)
        try { markStop(error) } catch {}
        return error
      }
      // isLeftover is the host's too. A check that throws stops nothing.
      const runsForLeftover = () => {
        try { return isLeftover() === true } catch { return false }
      }
      carried.start = (boundMs) => {
        const now = clock()
        leftoverDeadline = now + steps.leftoverBound
        leftoverSeen = false
        steps.bound = boundMs
        steps.deadline = now + boundMs
        steps.lastClock = now
        steps.stride = 1
        steps.stopped = false
        steps.memoryReadAt = now
        steps.memoryWasRead = false
        steps.memoryStopped = false
      }
      // checkMemory is the host's too. A check that throws stops nothing.
      const isOverMemory = () => {
        let isOver = false
        try {
          isOver = checkMemory(!steps.memoryWasRead) === true
          steps.memoryWasRead = true
        } catch {}
        steps.memoryReadAt = clock() + ${Efn}
        return isOver
      }
      const clockStop = (ms) =>
        stop(
          'REPL: a turn ran past ' + ms + ' ms, its wall clock, and ' +
            "was stopped. A turn is the code that runs from the script's start, " +
            "a tool call's result or a timer's firing until the next tool call's " +
            'result or timer. Slow built-in calls, such as a regular expression ' +
            'match over a long input, use that time up: give such calls less to ' +
            'do, or await a tool call or a timer between them.',
        )
      // Steps are handed out a stride at a time: left counts the current stride
      // down, rest is the budget not yet handed out. Only the step that ends a
      // stride gets here, to read the clock; that step is not counted yet.
      const nextStride = () => {
        if (steps.rest <= 0) {
          steps.left = 0
          if (!steps.budgetStopped) {
            steps.budgetStopped = true
            steps.budgetStops++
          }
          throw stop(
            'REPL: a turn ran ' + steps.budget + ' steps, its budget (a step is ' +
              'one pass through a loop or one call of a function), and was ' +
              "stopped. A turn is the code that runs from the script's start, a " +
              "tool call's result or a timer's firing until the next tool call's " +
              'result or timer. End the loop, or await a tool call or a timer in it.',
          )
        }
        const now = clock()
        // The shorter clock stops only the code of an entry that is over. It
        // runs twice, because a live script may have used up the first period.
        if (now > leftoverDeadline && runsForLeftover()) {
          if (leftoverSeen) {
            steps.left = 0
            throw stop(${_(cHr)})
          }
          leftoverSeen = true
          leftoverDeadline = now + steps.leftoverBound
        }
        if (now > steps.deadline) {
          steps.left = 0
          if (!steps.stopped) {
            steps.stopped = true
            steps.clockStops++
          }
          throw clockStop(steps.bound)
        }
        if (steps.memoryStopped || (now >= steps.memoryReadAt && isOverMemory())) {
          steps.left = 0
          if (!steps.memoryStopped) {
            steps.memoryStopped = true
            steps.memoryStops++
          }
          throw stop(${_(iHr())})
        }
        const stride =
          now - steps.lastClock >= ${vUr}
            ? 1
            : steps.stride < ${gjo}
              ? steps.stride * 2
              : ${gjo}
        steps.lastClock = now
        steps.stride = stride
        const take = stride < steps.rest ? stride : steps.rest
        steps.rest -= take
        steps.left = take - 1
      }
      return () => {
        if (--steps.left < 0) {
          nextStride()
        }
      }
    })(globalThis.${d}) } finally { delete globalThis.${d} } })();`,e,o.rejectImport),h.start===void 0)throw Error("REPL: internal error: the step counter did not set up its clock (installStepBudget). This is a fault in the REPL tool, not in the script.");F.set(t,{start:h.start,owner:void 0})}function we(e,t,o){let n=x(`'use strict';
    const ${Ovt} = (() => {
      const { apply, getOwnPropertyDescriptor } = Reflect
      const { get, set } = WeakMap.prototype
      const written = new WeakMap()
      const mark = (literal) => {
        apply(set, written, [literal, getOwnPropertyDescriptor(literal, 'raw')])
        return literal
      }
      mark.checkWith = (isOff) => (value) => {
        const marked = apply(get, written, [value])
        const current = marked && getOwnPropertyDescriptor(value, 'raw')
        return (current !== undefined && current.value === marked.value && current.get === marked.get) || isOff()
      }
      return mark
    })();
    ${Ovt}.checkWith`,e,t.rejectImport);if(typeof n!=="function")throw Error("REPL: internal error: the raw mark did not set up its check (installRawMark). This is a fault in the REPL tool, not in the script.");return n(Q(t,o,"rawCheckIsOff"))}function se(e,t){let o=aue();z(t.steps);try{return e.runInContext(t.vmContext,{timeout:o})}catch(n){if(WHt(),AN(n)&&k(n)==="ERR_SCRIPT_EXECUTION_TIMEOUT"){e7e();let a=Error(`REPL: the script's synchronous run took ${o} ms, its wall clock, and was stopped. The step budget counts loops and calls, not the time one built-in call takes, such as a regular expression match over a long input; give such a call less to do.`);throw a.stack="",a}throw n}}function x(e,t,o){return hq(B.runInContext(e,t,{importModuleDynamically:o}))}import*as ie from"vm";class H{#e;constructor(e){this.#e=e}enter(e){let t=this.#e,o=te(t,e.tools,e.toolUseContext,e.canUseTool,e.parentMessage,e.lane,e.onProgress,e.onInnerResultCommitted,e.selfEvalId,e.onHostWait,e.stopSignal,e.scriptCheck,e.verdictPlace);return o.begin(),o.endOnAbort(e.stopSignal),new ae(t,o)}thrownText(e){return AN(e)?e.message:FRn(Y3a(e,this.#e.sealers))}thrownWhere(e,t){return AN(e)?"":lHr(this.#e.sealers.errStack(e),t)}}class ae{binding;pauseSource;#e;#n;#o;#t;constructor(e,t){this.#e=e,this.binding=t,this.pauseSource={self:t,outstanding:e.outstanding,ownTimers:()=>t.timers.size,subscribeTurns:(o)=>e.shared.turns.started.subscribe(o)}}end(e){this.binding.end(e),this.#r()?.end()}namesNotSet(){return this.#r()?.namesNotSet()??[]}isUnsetRead(e){return this.#r()?.isUnsetRead(e)===!0}#r(){let e=this.#t;if(e!==void 0){let t=G(this.#e.reached,String(e.slot));if(typeof t==="number")this.#e.shared.unset.reach(e.slot,t)}return e}stops(){return oe(this.#e,this.binding)}prepare(e,t){return this.#e.shared.unset.reachAll((o)=>G(this.#e.reached,String(o))),this.#t=aHr(this.binding,e,t,this.#e.isGlobalName),this.#t.code}compile(){let e=this.#t?.code??"";this.#n=new ie.Script(e,{filename:kfn,lineOffset:kUo(e),importModuleDynamically:this.#e.sealers.rejectImport})}start(){let e=this.#n,t=this.#t;if(e===void 0||t===void 0)throw Error("a script starts after it is compiled");re(this.#e,this.binding),t.started=!0,this.#o=this.#e.currentCall.run(this.binding,()=>se(e,this.#e))}settled(){return this.#e.sealers.awaitVM(this.#o).then((t)=>{if(this.#t!==void 0)this.#t.returned=!0;return Z(this.#e,this.binding,izl(t.v))}).then()}}function VGl(e){if(!ve()&&S("tengu_breezy_cupcake",!1)===!0){let{doTurnsWork:o}=((...args)=>{const value=import.meta.require(...args);return typeof args[0]==="string"&&args[0].endsWith(".embedded.txt")?value.default:value})("./chunk-973n039x.js");if(o()){let{createRepl:n}=((...args)=>{const value=import.meta.require(...args);return typeof args[0]==="string"&&args[0].endsWith(".embedded.txt")?value.default:value})("./chunk-zb9zb1da.js");return n(e)}}return ee(e)}function Y0r(e){return!(("isLost"in e)&&e.isLost)}function qGl(e){return"runs"in e?e.runs:new H(e)}
export{VGl,Y0r,qGl};
