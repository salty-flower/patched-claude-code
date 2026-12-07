// biome-ignore-all lint/suspicious/noTemplateCurlyInString: Fixtures contain literal JavaScript templates.
import { expect, test } from "bun:test"
import {
  type AstTransformPatch,
  applyAstTransformPatches,
  prepareAstTransformPatches,
  verifyAstTransformPatch,
  verifyAstTransformPatches,
} from "../lib/ast-transform-patches"

test("graph preparation collects local counts and emits reusable bytes in two parses", () => {
  const phases: string[] = []
  const patch: AstTransformPatch = {
    name: "calls",
    expectedMatches: 3,
    ast: { schema: 1, match: { node: "CallExpression", callee_property: "run" } },
    transform: { op: "append_call_arg", arg: "true" },
  }
  const result = prepareAstTransformPatches("x.run();y.run()", [patch], {
    collectMatches: true,
    onParse: (phase) => phases.push(phase),
  })
  expect(result.results[0]).toMatchObject({ ok: true, matches: 2 })
  expect(result.source).toBe("x.run(true);y.run(true)")
  expect(phases).toEqual(["initial", "final"])
  expect(prepareAstTransformPatches("x.run();y.run()", [patch]).results[0].ok).toBe(false)
})

test("graph preparation rejects invalid captures, syntax, and overlapping edits", () => {
  const patch: AstTransformPatch = {
    name: "calls",
    ast: { schema: 1, match: { node: "CallExpression" } },
    transform: { op: "append_call_arg", arg: "true" },
  }
  for (const patches of [
    [patch, { ...patch, name: "overlap", transform: { op: "replace_node" as const, value: "false" } }],
    [{ ...patch, transform: { op: "append_call_arg" as const, arg: "[" } }],
    [{ ...patch, transform: { op: "append_call_arg" as const, arg: "%%CAPTURE:missing%%" } }],
  ]) {
    const result = prepareAstTransformPatches("x.run()", patches, { collectMatches: true })
    expect(result.results.some((entry) => !entry.ok)).toBe(true)
    expect(result.source).toBe("x.run()")
  }
})

test("independent locator audits share the initial parse without combining ordered transforms", () => {
  const phases: string[] = []
  const patch: AstTransformPatch = {
    name: "calls",
    ast: { schema: 1, match: { node: "CallExpression" } },
    transform: { op: "append_call_arg", arg: "true" },
  }
  const result = prepareAstTransformPatches("x.run()", [patch, patch], {
    collectMatches: true,
    independent: true,
    onParse: (phase) => phases.push(phase),
  })
  expect(result.results.every((entry) => entry.ok)).toBe(true)
  expect(phases).toEqual(["initial", "final", "final"])
  expect(result.source).toBe("x.run()")
})

test("legacy verification validates final JavaScript even with no edits", () => {
  const result = verifyAstTransformPatches("const value: number = 1", [
    {
      name: "absent",
      expectedMatches: 0,
      ast: { schema: 1, match: { node: "CallExpression" } },
      transform: { op: "append_call_arg", arg: "true" },
    },
  ])
  expect(result[0].ok).toBe(false)
  expect(result[0].message).toContain("JavaScript parse failed")
})

test("graph preparation cannot let two individually invalid transforms repair each other", () => {
  const patches: AstTransformPatch[] = [
    {
      name: "open",
      ast: { schema: 1, match: { node: "NumericLiteral", source: "1" } },
      transform: { op: "replace_node", value: "[1" },
    },
    {
      name: "close",
      ast: { schema: 1, match: { node: "NumericLiteral", source: "2" } },
      transform: { op: "replace_node", value: "2]" },
    },
  ]
  expect(prepareAstTransformPatches("f(1,2)", patches).results.every((result) => result.ok)).toBe(true)
  const result = prepareAstTransformPatches("f(1,2)", patches, { collectMatches: true, validateIndividually: true })
  expect(result.results.every((entry) => !entry.ok)).toBe(true)
  expect(result.source).toBe("f(1,2)")
})

test("append_call_arg appends one argument to a uniquely matched call", () => {
  const result = applyAstTransformPatches('const out=tK.createElement(V,null,"Read image (",q,")")', [
    {
      name: "append path suffix",
      ast: {
        schema: 1,
        match: { node: "CallExpression", callee_property: "createElement", string_literal: "Read image (" },
      },
      transform: { op: "append_call_arg", arg: "Z" },
    },
  ])

  expect(result.source).toBe('const out=tK.createElement(V,null,"Read image (",q,")",Z)')
  expect(result.reports).toEqual([
    expect.objectContaining({
      name: "append path suffix",
      op: "append_call_arg",
      matches: 1,
    }),
  ])
})

test("direct_string_literal matches only direct string arguments", () => {
  const result = applyAstTransformPatches('const out=c("outer",c("inner"));const other=c("leaf")', [
    {
      name: "append to direct inner call",
      ast: { schema: 1, match: { node: "CallExpression", callee_property: "c", direct_string_literal: "inner" } },
      transform: { op: "append_call_arg", arg: "Z" },
    },
  ])

  expect(result.source).toBe('const out=c("outer",c("inner",Z));const other=c("leaf")')
})

test("source matches the exact node source", () => {
  const result = applyAstTransformPatches('switch(t){case"outer":switch(u){case"inner":return;}}', [
    {
      name: "replace leaf case",
      ast: { schema: 1, match: { node: "SwitchCase", string_literal: "inner", source: 'case"inner":return;' } },
      transform: { op: "replace_node", value: 'case"inner":{return ok()}' },
    },
  ])

  expect(result.source).toBe('switch(t){case"outer":switch(u){case"inner":{return ok()}}}')
})

test("source_regex matches against the node source", () => {
  const result = applyAstTransformPatches("var outer=()=>{let C={target:1}};let C={target:2}", [
    {
      name: "replace top-level let",
      ast: {
        schema: 1,
        match: { node: "VariableDeclaration", source_regex: "^let C=\\{target:2\\}", string: "target" },
      },
      transform: { op: "replace_node", value: "let C={target:3}" },
    },
  ])

  expect(result.source).toBe("var outer=()=>{let C={target:1}};let C={target:3}")
})

test("set_call_arg replaces an existing positional argument", () => {
  const result = applyAstTransformPatches("const out=L4.createElement(yr5,{key:J,item:w,verbose:q})", [
    {
      name: "force verbose",
      ast: {
        schema: 1,
        match: { node: "CallExpression", callee_property: "createElement", object_property: "verbose" },
      },
      transform: { op: "set_call_arg", index: 1, value: "{key:J,item:w,verbose:!0}" },
    },
  ])

  expect(result.source).toBe("const out=L4.createElement(yr5,{key:J,item:w,verbose:!0})")
})

test("set_object_property updates an existing property and appends a missing one", () => {
  const result = applyAstTransformPatches("const a={verbose:q};const b={key:J}", [
    {
      name: "update verbose",
      ast: { schema: 1, match: { node: "ObjectExpression", object_property: "verbose" } },
      transform: { op: "set_object_property", property: "verbose", value: "!0" },
    },
    {
      name: "add verbose",
      ast: { schema: 1, match: { node: "ObjectExpression", object_property: "key" } },
      transform: { op: "set_object_property", property: "verbose", value: "!0" },
    },
  ])

  expect(result.source).toBe("const a={verbose:!0};const b={key:J,verbose:!0}")
})

test("applies an AST transform batch with one initial parse and one final parse", () => {
  let parses = 0
  const result = applyAstTransformPatches(
    "const a={verbose:q};const b={key:J}",
    [
      {
        name: "update verbose",
        ast: { schema: 1, match: { node: "ObjectExpression", object_property: "verbose" } },
        transform: { op: "set_object_property", property: "verbose", value: "!0" },
      },
      {
        name: "add verbose",
        ast: { schema: 1, match: { node: "ObjectExpression", object_property: "key" } },
        transform: { op: "set_object_property", property: "verbose", value: "!0" },
      },
    ],
    { onParse: () => parses++ },
  )

  expect(result.source).toBe("const a={verbose:!0};const b={key:J,verbose:!0}")
  expect(parses).toBe(2)
})

test("replace_function_body preserves the function signature", () => {
  const result = applyAstTransformPatches("function SP_(H,_=H){let q=H.filter(hn);return q}", [
    {
      name: "preserve history",
      ast: { schema: 1, match: { node: "FunctionDeclaration", function_name: "SP_" } },
      transform: { op: "replace_function_body", body: "{return H.filter(hn)}" },
    },
  ])

  expect(result.source).toBe("function SP_(H,_=H){return H.filter(hn)}")
})

test("identifier captures carry minified bindings into transform templates", () => {
  const patch = {
    name: "return the feature input",
    ast: {
      schema: 1 as const,
      match: { node: "FunctionDeclaration", string_literal: "stable-feature" },
      captures: {
        input: { kind: "identifier" as const, path: "params.0" },
        helper: {
          kind: "identifier" as const,
          select: { node: "CallExpression", direct_string_literal: "stable-feature" },
          path: "callee",
        },
      },
    },
    transform: {
      op: "replace_function_body" as const,
      body: '{return %%CAPTURE:helper%%(%%CAPTURE:input%%,"patched")}',
    },
  }

  expect(applyAstTransformPatches('function a(x){return q(x,"stable-feature")}', [patch]).source).toBe(
    'function a(x){return q(x,"patched")}',
  )
  expect(applyAstTransformPatches('function Z($Q){return $m($Q,"stable-feature")}', [patch]).source).toBe(
    'function Z($Q){return $m($Q,"patched")}',
  )
})

test("captures are resolved independently for every matched node", () => {
  const result = applyAstTransformPatches('function a(x){return x+"stable"}function b(y){return y+"stable"}', [
    {
      name: "guard each input",
      expectedMatches: 2,
      ast: {
        schema: 1,
        match: { node: "FunctionDeclaration", string_literal: "stable" },
        captures: { input: { kind: "identifier", path: "params.0" } },
      },
      transform: { op: "prepend_function_body", code: "if(!%%CAPTURE:input%%)return;" },
    },
  ])

  expect(result.source).toBe(
    'function a(x){if(!x)return;return x+"stable"}function b(y){if(!y)return;return y+"stable"}',
  )
})

test("capture selectors fail closed when their semantic descendant is ambiguous", () => {
  expect(() =>
    applyAstTransformPatches('function a(x){first(x,"stable");second(x,"stable")}', [
      {
        name: "ambiguous helper",
        ast: {
          schema: 1,
          match: { node: "FunctionDeclaration", string_literal: "stable" },
          captures: {
            helper: {
              kind: "identifier",
              select: { node: "CallExpression", direct_string_literal: "stable" },
              path: "callee",
            },
          },
        },
        transform: { op: "prepend_function_body", code: "use(%%CAPTURE:helper%%);" },
      },
    ]),
  ).toThrow("selector expected 1 match inside target, got 2")
})

test("capture selectors can identify member-expression properties", () => {
  const result = applyAstTransformPatches('function a(x){return registry.resolve(x,"stable")}', [
    {
      name: "capture the receiver",
      ast: {
        schema: 1,
        match: { node: "FunctionDeclaration", string_literal: "stable" },
        captures: {
          receiver: {
            kind: "identifier",
            select: { node: "MemberExpression", member_property: "resolve" },
            path: "object",
          },
        },
      },
      transform: { op: "prepend_function_body", code: "warm(%%CAPTURE:receiver%%);" },
    },
  ])

  expect(result.source).toBe('function a(x){warm(registry);return registry.resolve(x,"stable")}')
})

test("identifier captures fail closed on invalid paths and undeclared placeholders", () => {
  const source = 'function a(x){return x+"stable"}'
  expect(() =>
    applyAstTransformPatches(source, [
      {
        name: "invalid binding path",
        ast: {
          schema: 1,
          match: { node: "FunctionDeclaration", string_literal: "stable" },
          captures: { input: { kind: "identifier", path: "body" } },
        },
        transform: { op: "prepend_function_body", code: "use(%%CAPTURE:input%%);" },
      },
    ]),
  ).toThrow("must resolve to an Identifier, got BlockStatement")

  expect(() =>
    applyAstTransformPatches(source, [
      {
        name: "missing binding declaration",
        ast: { schema: 1, match: { node: "FunctionDeclaration", string_literal: "stable" } },
        transform: { op: "prepend_function_body", code: "use(%%CAPTURE:input%%);" },
      },
    ]),
  ).toThrow("references undeclared capture input")

  expect(() =>
    applyAstTransformPatches(source, [
      {
        name: "malformed placeholder",
        ast: { schema: 1, match: { node: "FunctionDeclaration", string_literal: "stable" } },
        transform: { op: "prepend_function_body", code: "use(%%CAPTURE:bad-name%%);" },
      },
    ]),
  ).toThrow("contains an invalid capture placeholder")
})

test("replace_function_body_with_first_var_initializer_return preserves minified initializer names", () => {
  const result = applyAstTransformPatches(
    'function SP_(H,_=H){let q=H.filter(hn);if(provider()==="ant")return q;let K=expand(_);return rewrite(q,K)}',
    [
      {
        name: "return filtered transcript directly",
        ast: {
          schema: 1,
          match: { node: "FunctionDeclaration", string_literal: "ant", string: ".filter(" },
        },
        transform: { op: "replace_function_body_with_first_var_initializer_return" },
      },
    ],
  )

  expect(result.source).toBe("function SP_(H,_=H){return H.filter(hn)}")
})

test("method_name matches class methods by key", () => {
  const result = applyAstTransformPatches(
    "class A{isEnabled(){if(flag())return!1;return!0}render(){if(flag())return!1;return!0}}",
    [
      {
        name: "force only the gate method",
        ast: { schema: 1, match: { node: "ClassMethod", method_name: "isEnabled", string: "return!1;return!0" } },
        transform: { op: "replace_function_body", body: "{return!0}" },
      },
    ],
  )

  expect(result.source).toBe("class A{isEnabled(){return!0}render(){if(flag())return!1;return!0}}")
})

test("body_statement_count matches functions by block size", () => {
  const result = applyAstTransformPatches(
    'function feature(){return flag("tengu_harbor",!1)}function startup(){setup();return flag("tengu_harbor")}',
    [
      {
        name: "force compact feature flag",
        ast: {
          schema: 1,
          match: { node: "FunctionDeclaration", string_literal: "tengu_harbor", body_statement_count: 1 },
        },
        transform: { op: "replace_function_body", body: "{return!0}" },
      },
    ],
  )

  expect(result.source).toBe('function feature(){return!0}function startup(){setup();return flag("tengu_harbor")}')
})

test("wrap_expression substitutes the matched expression into a template", () => {
  const result = applyAstTransformPatches("const Hp=nH?void 0:Ws7(jH,qH)", [
    {
      name: "hide effort notification",
      ast: { schema: 1, match: { node: "ConditionalExpression", string: "Ws7(jH,qH)" } },
      transform: { op: "wrap_expression", template: "hidden?void 0:%%EXPR%%" },
    },
  ])

  expect(result.source).toBe("const Hp=hidden?void 0:nH?void 0:Ws7(jH,qH)")
})

test("replace_node replaces the exact matched node range", () => {
  const result = applyAstTransformPatches('switch(t){case"thinking_delta":return;case"x":return}', [
    {
      name: "stream thinking",
      ast: { schema: 1, match: { node: "SwitchCase", string_literal: "thinking_delta" } },
      transform: { op: "replace_node", value: 'case"thinking_delta":{return streamThinking()}' },
    },
  ])

  expect(result.source).toBe('switch(t){case"thinking_delta":{return streamThinking()}case"x":return}')
})

test("replace_with_consequent unwraps a conditional statement", () => {
  const result = applyAstTransformPatches("if(j)ZH.preserveToolUseResults=!0;next()", [
    {
      name: "preserve tool results unconditionally",
      ast: { schema: 1, match: { node: "IfStatement", string: "preserveToolUseResults=!0" } },
      transform: { op: "replace_with_consequent" },
    },
  ])

  expect(result.source).toBe("ZH.preserveToolUseResults=!0;next()")
})

test("prepend_function_body inserts code at the start of a function body", () => {
  const result = applyAstTransformPatches("function read(H){switch(H.type){case'text':return H.text}}", [
    {
      name: "add path suffix locals",
      ast: { schema: 1, match: { node: "FunctionDeclaration", function_name: "read" } },
      transform: { op: "prepend_function_body", code: 'let P=arguments[2]?.input?.file_path,Z=P?` / ${P}`:"";' },
    },
  ])

  expect(result.source).toBe(
    "function read(H){let P=arguments[2]?.input?.file_path,Z=P?` / ${P}`:\"\";switch(H.type){case'text':return H.text}}",
  )
})

test("insert_after_node inserts a sibling statement after the matched node", () => {
  const result = applyAstTransformPatches(
    'function load(P){let G=join(P,"CLAUDE.md");let W=join(P,".claude","CLAUDE.md")}',
    [
      {
        name: "load AGENTS.md",
        ast: { schema: 1, match: { node: "VariableDeclaration", string: 'join(P,"CLAUDE.md")' } },
        transform: { op: "insert_after_node", code: 'let Q=join(P,"AGENTS.md");' },
      },
    ],
  )

  expect(result.source).toBe(
    'function load(P){let G=join(P,"CLAUDE.md");let Q=join(P,"AGENTS.md");let W=join(P,".claude","CLAUDE.md")}',
  )
})

test("replace_substring rewrites a unique text range inside the matched node", () => {
  const result = applyAstTransformPatches("function enabled(){if(flag())return!1;return!0}", [
    {
      name: "force enabled",
      ast: { schema: 1, match: { node: "FunctionDeclaration", function_name: "enabled" } },
      transform: { op: "replace_substring", find: "if(flag())return!1;", value: "" },
    },
  ])

  expect(result.source).toBe("function enabled(){return!0}")
})

test("replace_substring can apply to an intentional number of matched nodes", () => {
  const result = applyAstTransformPatches(
    "class A{isEnabled(){if(flag())return!1;return!0}}class B{isEnabled(){if(flag())return!1;return!0}}",
    [
      {
        name: "force enabled siblings",
        expectedMatches: 2,
        ast: { schema: 1, match: { node: "ClassMethod", string: "if(flag())return!1;return!0" } },
        transform: { op: "replace_function_body", body: "{return!0}" },
      },
    ],
  )

  expect(result.source).toBe("class A{isEnabled(){return!0}}class B{isEnabled(){return!0}}")
  expect(result.reports).toEqual([
    expect.objectContaining({
      name: "force enabled siblings",
      matches: 2,
    }),
  ])
})

test("locator fails closed when the selector is ambiguous", () => {
  expect(() =>
    applyAstTransformPatches('a.createElement(V,null,"Read image (");b.createElement(V,null,"Read image (")', [
      {
        name: "ambiguous append",
        ast: {
          schema: 1,
          match: { node: "CallExpression", callee_property: "createElement", string_literal: "Read image (" },
        },
        transform: { op: "append_call_arg", arg: "Z" },
      },
    ]),
  ).toThrow("expected 1 AST match(es) for ambiguous append, got 2")
})

test("verifyAstTransformPatch reports locator count and transform preconditions without applying edits", () => {
  const source = 'const out=tK.createElement(V,null,"Read image (",q,")")'
  const report = verifyAstTransformPatch(source, {
    name: "append path suffix",
    ast: {
      schema: 1,
      match: { node: "CallExpression", callee_property: "createElement", string_literal: "Read image (" },
    },
    transform: { op: "append_call_arg", arg: "Z" },
  })

  expect(report).toMatchObject({
    ok: true,
    matches: 1,
    message: "AST locator matches 1 node(s)",
    start: 10,
    end: source.length,
  })
  // The verifier reports where each match landed so the rendered-symbol
  // checker can resolve injected names in the matched node's scope.
  expect(report.matchRanges).toEqual([{ start: 10, end: source.length }])
  expect(report.captureValues).toEqual([{}])
})

test("verifies an AST transform batch with one initial parse and one final parse", () => {
  let parses = 0
  const reports = verifyAstTransformPatches(
    "const a={verbose:q};const b={key:J}",
    [
      {
        name: "update verbose",
        ast: { schema: 1, match: { node: "ObjectExpression", object_property: "verbose" } },
        transform: { op: "set_object_property", property: "verbose", value: "!0" },
      },
      {
        name: "add verbose",
        ast: { schema: 1, match: { node: "ObjectExpression", object_property: "key" } },
        transform: { op: "set_object_property", property: "verbose", value: "!0" },
      },
    ],
    { onParse: () => parses++ },
  )

  expect(reports).toEqual([
    expect.objectContaining({ ok: true, matches: 1 }),
    expect.objectContaining({ ok: true, matches: 1 }),
  ])
  expect(parses).toBe(2)
})
