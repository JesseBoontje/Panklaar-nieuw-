import assert from "node:assert/strict";
import { test } from "node:test";
import { sleutelKnop, sleutelWoord } from "../../src/apparaat.ts";

test("Face ID op de iPhone, Touch ID op de Mac", () => {
  assert.equal(sleutelWoord("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)"), "Face ID");
  assert.equal(sleutelWoord("Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0)"), "Touch ID");
  assert.equal(sleutelKnop("Mozilla/5.0 (Linux; Android 15)"), "Toegangssleutel");
});
