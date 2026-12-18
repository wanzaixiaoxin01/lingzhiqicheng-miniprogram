import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { runInNewContext } from "node:vm";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const pageScript = readFileSync(resolve(root, "pages/growth/index.js"), "utf8");
const pageMarkup = readFileSync(resolve(root, "pages/growth/index.wxml"), "utf8");
const apiScript = readFileSync(resolve(root, "services/api.js"), "utf8");

test("learning machine posters are loaded from server configuration", () => {
  assert.match(apiScript, /getLearningMachinePosters/);
  assert.match(apiScript, /\/api\/public\/learning-machine-posters/);
  assert.match(pageScript, /getLearningMachinePosters/);
  assert.match(pageScript, /onLoad\(\)/);
});

function setup(getLearningMachinePosters, wx = {}) {
  let page;
  runInNewContext(pageScript.replace(/^import .*;\r?\n/, ""), {
    getLearningMachinePosters,
    wx,
    Page(value) {
      page = value;
      page.setData = (data) => Object.assign(page.data, data);
    }
  });
  return page;
}

test("empty or unreachable poster API keeps packaged product photos visible", async () => {
  const packOptions = JSON.parse(readFileSync(resolve(root, "project.config.json"), "utf8")).packOptions;
  const sources = [async () => ({ posters: [] }), async () => { throw new Error("offline"); }];
  for (const source of sources) {
    const page = setup(source);
    const localImages = Array.from(page.data.marketingImages);
    assert.ok(localImages.length > 0);
    for (const path of localImages) {
      assert.ok(path.startsWith("/assets/learn-machine/"));
      assert.ok(existsSync(resolve(root, path.slice(1))));
      assert.ok(!packOptions.ignore.some(({ type, value }) =>
        type === "folder" && path.startsWith("/" + value + "/")));
    }
    await page.loadPosters();
    assert.deepEqual(Array.from(page.data.marketingImages), localImages);
  }
  assert.doesNotMatch(pageMarkup, /敬请期待/);
});

test("configured posters take priority until an image fails to load", async () => {
  const url = "https://example.test/poster.jpg";
  const page = setup(async () => ({ posters: [{ url }] }));
  const localImages = Array.from(page.data.marketingImages);
  await page.loadPosters();
  assert.deepEqual(Array.from(page.data.marketingImages), [url]);
  assert.match(pageMarkup, /binderror="useLocalPosters"/);
  page.useLocalPosters();
  assert.deepEqual(Array.from(page.data.marketingImages), localImages);
});

test("failed consultation call offers to copy the service number", () => {
  let call;
  let modal;
  let copied;
  const page = setup(undefined, {
    makePhoneCall(options) { call = options; },
    showModal(options) { modal = options; },
    setClipboardData({ data }) { copied = data; }
  });
  assert.match(pageMarkup, /bindtap="callService"/);
  assert.match(pageMarkup, /\{\{contactPhone\}\}/);
  page.callService();
  assert.equal(call.phoneNumber, page.data.contactPhone);
  call.fail({ errMsg: "makePhoneCall:fail cancel" });
  assert.equal(modal, undefined);
  call.fail({ errMsg: "makePhoneCall:fail unsupported" });
  assert.match(modal.content, new RegExp(call.phoneNumber));
  modal.success({ confirm: true });
  assert.equal(copied, call.phoneNumber);
});
