import test from "node:test";
import assert from "node:assert/strict";
import { saveExitScreen } from "./save-exit.js";

function render(screen) {
  const buttons = new Map();
  const gui = {
    text() {},
    build() { buttons.clear(); screen.init(gui, 320, 240); },
    button(rect, label, action, { enabled }) {
      const b = { enabled, action, enable(on) { b.enabled = on; } };
      buttons.set(label, b);
      return b;
    },
  };
  gui.build();
  return buttons;
}

test("pending save cannot be dismissed or quit twice", () => {
  const screen = saveExitScreen({ back: () => assert.fail("left before commit") });
  assert.equal(render(screen).size, 0);
  screen.escape();
});

test("failed save keeps the recovery screen until retry or cancellation, even during backup", async () => {
  let finish, retries = 0, returns = 0;
  const screen = saveExitScreen({
    failed: true, retry: () => retries++, back: () => returns++,
    backup: () => new Promise(resolve => { finish = resolve; }),
  });
  const buttons = render(screen);
  const pending = buttons.get("Download Backup").action();
  screen.escape();
  assert.ok([...buttons.values()].every(b => !b.enabled));
  finish();
  await pending;
  assert.equal(returns, 0);
  assert.ok([...buttons.values()].every(b => b.enabled));
  buttons.get("Retry Save and Quit").action();
  assert.equal(retries, 1);
  screen.escape();
  assert.equal(returns, 1);
});
