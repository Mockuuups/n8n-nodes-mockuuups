import assert from "node:assert/strict";
import { createRequire } from "node:module";
import test from "node:test";

const require = createRequire(import.meta.url);
const { Mockuuups } = require("../dist/nodes/Mockuuups/Mockuuups.node.js");
const { MockuuupsApi } = require("../dist/credentials/MockuuupsApi.credentials.js");
const { MockuuupsOAuth2Api } = require("../dist/credentials/MockuuupsOAuth2Api.credentials.js");

function createFakeExecuteContext(params, responses) {
  const calls = [];
  let idx = 0;

  return {
    calls,
    getInputData() {
      return [{ json: {} }];
    },
    getNode() {
      return { name: "Mockuuups Studio" };
    },
    continueOnFail() {
      return false;
    },
    getNodeParameter(name, _itemIndex, fallback) {
      return name in params ? params[name] : fallback;
    },
    helpers: {
      assertBinaryData(_itemIndex, prop) {
        return { mimeType: "image/png", fileName: `${prop}.png` };
      },
      async getBinaryDataBuffer() {
        return Buffer.from([0x89, 0x50, 0x4e, 0x47]);
      },
      async prepareBinaryData(buffer, fileName, mimeType) {
        return { data: buffer.toString("base64"), fileName, mimeType };
      },
      async httpRequestWithAuthentication(credType, options) {
        calls.push({ credType, options });
        return responses[idx++];
      },
    },
  };
}

test("n8n credentials expose API Key and OAuth2 configs pointing at Mockuuups endpoints", () => {
  const apiCred = new MockuuupsApi();
  assert.equal(apiCred.name, "mockuuupsApi");
  assert.equal(apiCred.test.request.baseURL, "https://api.mockuuups.studio/v1");
  assert.equal(apiCred.test.request.url, "/account");

  const oauthCred = new MockuuupsOAuth2Api();
  assert.equal(oauthCred.name, "mockuuupsOAuth2Api");
  assert.deepEqual(oauthCred.extends, ["oAuth2Api"]);
  const byName = Object.fromEntries(oauthCred.properties.map((p) => [p.name, p.default]));
  assert.equal(byName.authUrl, "https://mockuuups.studio/oauth/authorize");
  assert.equal(byName.accessTokenUrl, "https://mockuuups.studio/oauth/token");
  assert.equal(byName.scope, "api");
});

test("n8n Mockuuups node auto-uploads binary input and renders via OAuth2", async () => {
  const node = new Mockuuups();
  assert.equal(node.description.usableAsTool, true);

  const ctx = createFakeExecuteContext(
    {
      authentication: "oAuth2",
      resource: "render",
      operation: "create",
      mockup: "YXpoZdyRLAKQHgQA",
      contentType: "binary",
      binaryPropertyName: "data",
      destination: "cdn",
      options: { size: 2000, format: "image/webp", cdnExpiration: "7 days" },
    },
    [
      JSON.stringify({ id: "upl_1234567890", contentType: "image/png", bytes: 4 }),
      { id: "rnd_99", state: "success", cdn: { download: "https://mockup.delivery/d/99" } },
    ],
  );

  const [out] = await node.execute.call(ctx);
  assert.equal(out.length, 1);
  assert.equal(out[0].json.id, "rnd_99");
  assert.equal(ctx.calls.length, 2);
  assert.equal(ctx.calls[0].credType, "mockuuupsOAuth2Api");
  assert.equal(ctx.calls[0].options.url, "https://api.mockuuups.studio/v1/uploads");
  assert.equal(ctx.calls[1].options.url, "https://api.mockuuups.studio/v1/renders");
  assert.deepEqual(ctx.calls[1].options.body, {
    mockup: "YXpoZdyRLAKQHgQA",
    contents: [{ type: "upload", id: "upl_1234567890" }],
    destination: "cdn",
    mode: "sync",
    size: 2000,
    format: "image/webp",
    cdn: { expiration: "7 days" },
  });
});

test("n8n Mockuuups node listSearch paginates mockup search results", async () => {
  const node = new Mockuuups();
  const ctx = createFakeExecuteContext({ authentication: "apiKey" }, [
    { pages: 3, mockups: [{ id: "m1", title: "iPhone on Desk" }] },
  ]);

  const res = await node.methods.listSearch.searchMockups.call(ctx, "desk", "1");
  assert.deepEqual(res, {
    results: [{ name: "iPhone on Desk", value: "m1" }],
    paginationToken: "2",
  });
  assert.equal(ctx.calls[0].credType, "mockuuupsApi");
  assert.deepEqual(ctx.calls[0].options.qs, { page: 1, limit: 50, q: "desk" });
});

test("n8n Mockuuups node defaults size to 1000px when Size option is omitted", async () => {
  const node = new Mockuuups();
  const ctx = createFakeExecuteContext(
    {
      authentication: "apiKey",
      resource: "render",
      operation: "create",
      mockup: "YXpoZdyRLAKQHgQA",
      contentType: "image",
      contentUrl: "https://example.com/a.png",
      destination: "cdn",
      options: {},
    },
    [{ id: "rnd_default", state: "success" }],
  );

  await node.execute.call(ctx);
  assert.equal(ctx.calls[0].options.body.size, 1000);
});
