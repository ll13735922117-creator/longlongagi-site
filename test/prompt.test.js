const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const test = require("node:test");
const vm = require("vm");

const code = fs.readFileSync(path.join(__dirname, "../js/app.js"), "utf8");
const sandbox = vm.createContext({});
vm.runInContext(code, sandbox);

const build = sandbox.buildAstraPrompt;
const follow = sandbox.buildAstraFollowUps;
const summary = sandbox.astraOptionSummary;

const base = {
  scene: "architecture",
  style: "photorealistic",
  camera: "wide",
  detail: "detailed",
  goal: "still",
  connection: "background",
  idea: "",
  avoid: ""
};

function withOpts(patch) {
  return Object.assign({}, base, patch);
}

test("each control changes the generated prompt", function () {
  const origin = build(base);
  const patches = [
    { scene: "character" },
    { style: "ink-wash" },
    { camera: "isometric" },
    { detail: "simple" },
    { goal: "animation" },
    { goal: "walkable" },
    { goal: "glb" },
    { connection: "mcp" },
    { idea: "A glass tea house on a cliff" },
    { avoid: "no neon trim" }
  ];
  patches.forEach(function (patch) {
    const next = build(withOpts(patch));
    assert.notEqual(next, origin, JSON.stringify(patch));
  });
});

test("output goal rewrites the required steps", function () {
  const still = build(base);
  const animation = build(withOpts({ goal: "animation" }));
  const walkable = build(withOpts({ goal: "walkable" }));
  const glb = build(withOpts({ goal: "glb" }));
  assert.match(still, /preview\.png/);
  assert.doesNotMatch(still, /frames 1 to 48/);
  assert.match(animation, /frames 1 to 48/);
  assert.match(animation, /24 fps/);
  assert.match(animation, /blender -b scene\.blend -o \/\/proof_ -f 1/);
  assert.match(walkable, /1\.6 meters/);
  assert.match(walkable, /continuous floor/i);
  assert.match(glb, /scene\.glb/);
  assert.match(glb, /bpy\.ops\.export_scene\.gltf/);
  assert.doesNotMatch(glb, /frames 1 to 48/);
});

test("connection changes who runs Blender", function () {
  const background = build(base);
  const mcp = build(withOpts({ connection: "mcp" }));
  assert.match(background, /run it with Blender in the background/);
  assert.match(background, /blender --background --python scene\.py/);
  assert.match(background, /Do not ask the user to click through the Blender window/);
  assert.match(mcp, /already open and connected over MCP/);
  assert.match(mcp, /Do not stop after pasting a script/);
  assert.ok(mcp.indexOf("already open and connected over MCP") < mcp.indexOf("blender --background --python scene.py"));
});

test("idea replaces the default subject and avoid is a hard limit", function () {
  const plain = build(base);
  assert.match(plain, /two-story courtyard house/);
  assert.doesNotMatch(plain, /Treat that leave-out line as a hard limit/);
  const custom = build(withOpts({ idea: "A glass tea house on a cliff", avoid: "no neon trim" }));
  assert.match(custom, /A glass tea house on a cliff/);
  assert.doesNotMatch(custom, /two-story courtyard house/);
  assert.match(custom, /no neon trim/);
  assert.match(custom, /Treat that leave-out line as a hard limit/);
  assert.match(custom, /Do not replace it with a different subject/);
});

test("style, camera, detail, and scene checks are specific", function () {
  const ink = build(withOpts({ style: "ink-wash", camera: "close", detail: "extra-high", scene: "character" }));
  assert.match(ink, /sumi-e/);
  assert.doesNotMatch(ink, /faceted meshes/);
  assert.match(ink, /70 to 100mm/);
  assert.match(ink, /edge wear/);
  assert.match(ink, /one figure/);
  const low = build(withOpts({ style: "low-poly", camera: "isometric", detail: "simple", scene: "vehicle" }));
  assert.match(low, /faceted meshes/);
  assert.match(low, /orthographic/);
  assert.match(low, /essential forms only/);
  assert.match(low, /believable stance/);
});

test("follow-ups are short next steps and change with the options", function () {
  const items = follow(base);
  assert.equal(items.length, 5);
  const ids = items.map(function (item) { return String(item.id); });
  assert.equal(ids.join(","), "fu-fix,fu-light,fu-wear,fu-move,fu-recover");
  const texts = items.map(function (item) { return item.text; });
  assert.equal(new Set(texts).size, 5);
  texts.forEach(function (text) {
    assert.ok(text.length < build(base).length);
    assert.doesNotMatch(text, /What you must do/);
    assert.match(text, /two-story courtyard house/);
  });
  const mcpFix = follow(withOpts({ connection: "mcp" }))[0].text;
  const backgroundFix = items[0].text;
  assert.match(mcpFix, /open Blender scene/);
  assert.match(backgroundFix, /background mode/);
  assert.notEqual(mcpFix, backgroundFix);
  const lowWear = follow(withOpts({ style: "low-poly" }))[2].text;
  const photoWear = items[2].text;
  assert.match(lowWear, /color breaks/);
  assert.match(photoWear, /edge wear/);
  const move = follow(withOpts({ goal: "animation" }))[3];
  assert.match(move.why, /hard to read/);
  assert.match(move.text, /already has a move/);
  assert.match(follow(withOpts({ avoid: "no people" }))[1].text, /Still leave out: no people/);
});

test("option summary names the current choices", function () {
  assert.match(summary(withOpts({ goal: "glb", connection: "mcp", idea: "a lantern" })), /Export GLB/);
  assert.match(summary(withOpts({ goal: "glb", connection: "mcp", idea: "a lantern" })), /Live MCP/);
  assert.match(summary(withOpts({ goal: "glb", connection: "mcp", idea: "a lantern" })), /your idea/);
});
