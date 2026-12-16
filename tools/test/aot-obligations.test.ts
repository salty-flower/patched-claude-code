import { expect, test } from "bun:test"
import { resolve } from "node:path"
import { verifyAotSurvey } from "../debug/check-aot-survey"

const survey = await Bun.file(resolve(import.meta.dir, "../../docs/research/2026-12-16-aot-obligations.tsv")).text()

test("every 2.1.337 obligation has a 2.1.347 proposal and retains its original decision, platforms and owners", () => {
  expect(verifyAotSurvey(survey)).toBe(169)
})

test("an omission or duplicate cannot count as coverage", () => {
  const [header, first, ...rest] = survey.split("\n")
  expect(() => verifyAotSurvey([header, ...rest].join("\n"))).toThrow()
  expect(() => verifyAotSurvey([header, first, first, ...rest].join("\n"))).toThrow(/repeated obligation/)
})

test("proposals cannot record an equivalence decision or omit a partial port's loss", () => {
  expect(() => verifyAotSurvey(survey.replace("\tportable\t", "\tupstream_equivalent\t"))).toThrow(/Invalid proposal/)
  expect(() => verifyAotSurvey(survey.replace(" Loss: ", " "))).toThrow(/Missing loss/)
})

test("a Mod cannot satisfy host telemetry obligations", () => {
  const changed = survey.replace(/(anti-trace\tdisable-raw-api-body-otel\t.*\t)native-required\t/, "$1portable\t")
  expect(() => verifyAotSurvey(changed)).toThrow(/Host authority required/)
})
