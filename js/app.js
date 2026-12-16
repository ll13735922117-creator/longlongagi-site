/* Fills a Blender prompt from the options on the page.
   Everything stays in the browser. This file does not call a server.

   Free uses live in localStorage under longlongagi.astra.freeUses.v1.
   That counter is not secure: the visitor can clear it. A stored id is
   one prompt this browser has already obtained. Obtaining it again
   does not add another use, and nothing here can mark a membership paid. */
(function () {
  "use strict";

  var SCENES = {
    architecture: {
      label: "Architecture",
      defaultSubject: "A two-story courtyard house in warm stone and dark timber, with a shaded gallery and a single tree in the court",
      direction: "Architecture: build a place a person could walk through. Include floors, walls, a roof or ceiling, openings, and the ground around the building. Keep a believable human scale, with doors about 2.1 meters tall. Show the structure, not a floating box."
    },
    character: {
      label: "Character",
      defaultSubject: "A lone field researcher in a linen coat and boots, standing with a notebook half closed",
      direction: "Character: model one character with a clear pose and a readable costume. Proportions should match the visual style on purpose. Add only the ground and the light needed to present the figure. Do not bury the pose in scenery."
    },
    vehicle: {
      label: "Vehicle",
      defaultSubject: "A compact electric delivery van with a rounded nose, a sliding side door, and a roof basket",
      direction: "Vehicle: model one vehicle with a believable stance: how it sits, how it steers or lifts, and how the panels meet. Include the cabin or cockpit and the parts that explain the design. Set it on a simple surface with a contact shadow."
    },
    environment: {
      label: "Environment",
      defaultSubject: "A quiet cedar forest opening onto a pale river bar at early morning, with mist and one fallen log in the foreground",
      direction: "Environment: build a landscape with a foreground, a middle distance, and a far background. Change the scale of forms so the place feels deep. Give the eye one landmark to land on."
    },
    "game-props": {
      label: "Game props",
      defaultSubject: "A lantern, a strapped crate, a coil of rope, and a tin cup, laid out as a camp kit",
      direction: "Game props: model a small kit of about three to six props that belong together. Give each one a clear silhouette and a shared sense of scale and material. Arrange them with space between pieces on a simple ground, like a game-art sheet."
    }
  };

  var STYLES = {
    photorealistic: {
      label: "Photorealistic",
      direction: "Photorealistic: use Principled BSDF materials, roughness that feels physical, and lights that could exist in the place, such as sun, sky, or practical lamps. Add slight wear and soft contact shadows. Avoid plastic highlights and perfect surfaces."
    },
    "low-poly": {
      label: "Low poly",
      direction: "Low poly: keep meshes faceted and light. Use flat or gently varied colors, hard edges, and little or no subdivision. The silhouette should read clearly at a small size. Skip photoreal textures."
    },
    stylized: {
      label: "Stylized",
      direction: "Stylized: exaggerate shape and color. A painterly or toon material is welcome. Favor a strong silhouette and a short color palette over real-world accuracy."
    },
    "ink-wash": {
      label: "Ink wash",
      direction: "Ink wash: aim for a sumi-e feeling. Use a near-monochrome ink palette, large quiet areas, soft edges, and a few dark accents. The light should feel like paper and brush rather than a photo studio."
    },
    "sci-fi": {
      label: "Sci-fi",
      direction: "Sci-fi: design hard-surface forms with panel lines, a clear function, and a few emissive accents. Mix metal, glass, and matte composite. Keep the design coherent rather than covering every surface in clutter."
    }
  };

  var CAMERAS = {
    wide: {
      label: "Wide establishing shot",
      direction: "Wide establishing shot: place the camera far enough to show the subject and its setting. Use a moderate wide lens, about 24 to 35mm. Leave a little open space above the subject. A viewer should understand the whole scene in one glance."
    },
    close: {
      label: "Close-up",
      direction: "Close-up: fill most of the frame with one telling part of the subject. Use a longer lens, about 70 to 100mm, and a shallow depth of field. Keep the focal point sharp."
    },
    fly: {
      label: "Fly-through",
      direction: "Fly-through: build a short, smooth camera path that moves through the space. Render the preview PNG from the moment when both the subject and the space are easy to read. Keep the path in the file so the move can be played later."
    },
    isometric: {
      label: "Isometric",
      direction: "Isometric: use an orthographic camera from a classic isometric angle, about 45 degrees of yaw and 35 degrees of elevation. Keep edges parallel, with the whole subject in frame and a margin around it. Do not use perspective distortion."
    }
  };

  var DETAILS = {
    simple: {
      label: "Simple",
      direction: "Simple: use only the essential forms. A handful of objects, broad shapes, and one clear material idea. Leave out tiny ornaments."
    },
    detailed: {
      label: "Detailed",
      direction: "Detailed: add secondary shapes, a few supporting props, and some material variation. The scene should feel occupied and considered, not like a bare primitive."
    },
    "extra-high": {
      label: "Extra high",
      direction: "Extra high: push surface detail such as edge wear, layered materials, small fittings, and careful light. Stay inside one script. Do not split the work across files."
    }
  };

  function cleanIdea(value) {
    return String(value || "").replace(/\u0000/g, "").replace(/\s+/g, " ").trim();
  }

  function buildPrompt(options) {
    var scene = SCENES[options.scene] || SCENES.architecture;
    var style = STYLES[options.style] || STYLES.photorealistic;
    var camera = CAMERAS[options.camera] || CAMERAS.wide;
    var detail = DETAILS[options.detail] || DETAILS.detailed;
    var idea = cleanIdea(options.idea);
    var subject = idea || scene.defaultSubject;
    var subjectNote = idea
      ? "Build the subject above, and do not replace it with a different subject."
      : "Build the subject above.";

    return [
      "You are GPT-6.3 Astra. Write one Blender Python script that builds the whole scene below from an empty file. Then run Blender in background mode, render a preview PNG, look at that render, and keep improving the script until the image matches this brief.",
      "",
      "Scene brief",
      "- Scene type: " + scene.label,
      "- Subject: " + subject,
      "- Visual style: " + style.label,
      "- Camera: " + camera.label,
      "- Detail level: " + detail.label,
      "- " + subjectNote,
      "",
      "How to build it",
      scene.direction,
      style.direction,
      camera.direction,
      detail.direction,
      "Use only Blender's built-in Python API (bpy). Do not download add-ons, images, or models. Create every object, material, light, and camera in this one script.",
      "",
      "What you must do",
      "1. Start from an empty Blender file. Delete the default cube, light, and camera, then build the full scene in one Python script.",
      "2. Run Blender in background mode and render a preview PNG. Make the script save the image as preview.png. Use a command like this: blender --background --python scene.py",
      "3. Look at the preview PNG. Judge the silhouette, the scale, the materials, the light, and whether the camera matches the brief.",
      "4. Keep improving the script, and render again after each change. Fix what the picture gets wrong. Stop when a new render looks complete and intentional.",
      "5. Reply with the final script, the exact background-mode command you ran, and a short note of what you changed after looking at each render.",
      "",
      "Constraints",
      "- One script only. Do not split the scene across files.",
      "- Use metric units and a believable size for this subject.",
      "- The preview is one still PNG, even if you also keep a camera path in the file."
    ].join("\n");
  }

  function wordLabel(text) {
    var count = text.trim() ? text.trim().split(/\s+/).length : 0;
    return count === 1 ? "1 word, ready to paste" : count + " words, ready to paste";
  }

  if (typeof document === "undefined") {
    globalThis.buildAstraPrompt = buildPrompt;
    return;
  }

  var FREE_LIMIT = 3;
  var STORAGE_KEY = "longlongagi.astra.freeUses.v1";
  var PLACEHOLDER_TEXT = "Press Generate to write your prompt.";
  var LOCKED_TEXT = "Your 3 free uses are gone. A monthly membership of $1 USD per month is required before a new prompt can be written here.";
  var memoryIds = null;

  function readIds() {
    if (memoryIds) return memoryIds.slice();
    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      var parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.ids)) return [];
      var seen = {};
      var ids = [];
      for (var i = 0; i < parsed.ids.length; i++) {
        var id = parsed.ids[i];
        if (typeof id !== "string" || !id || seen[id]) continue;
        seen[id] = true;
        ids.push(id);
        if (ids.length >= FREE_LIMIT) break;
      }
      return ids;
    } catch (error) {
      memoryIds = [];
      return [];
    }
  }

  function writeIds(ids) {
    if (memoryIds) {
      memoryIds = ids.slice();
      return;
    }
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ v: 1, ids: ids }));
    } catch (error) {
      memoryIds = ids.slice();
    }
  }

  function owns(id) {
    return !!id && readIds().indexOf(id) !== -1;
  }

  function usesLeft() {
    return Math.max(0, FREE_LIMIT - readIds().length);
  }

  function take(id) {
    var ids = readIds();
    if (ids.indexOf(id) !== -1) return "already";
    if (ids.length >= FREE_LIMIT) return "blocked";
    ids.push(id);
    writeIds(ids);
    return "taken";
  }

  function refund(id) {
    var ids = readIds().filter(function (item) {
      return item !== id;
    });
    writeIds(ids);
  }

  function usesSentence() {
    var left = usesLeft();
    if (left === 0) {
      return "You have no free uses left. A monthly membership of $1 USD per month is required to continue.";
    }
    if (left === 1) return "You have 1 free use left.";
    return "You have " + left + " free uses left.";
  }

  function init() {
    var form = document.getElementById("prompt-form");
    var output = document.getElementById("prompt-output");
    var wordCount = document.getElementById("word-count");
    var stale = document.getElementById("stale-note");
    var note = document.getElementById("generator-copy-note");
    var live = document.getElementById("copy-status");
    if (!form || !output) return;

    var freeUses = document.getElementById("free-uses");
    var freeUsesExamples = document.getElementById("free-uses-examples");
    var membership = document.getElementById("membership");
    var membershipHeading = document.getElementById("membership-heading");
    var membershipNote = document.getElementById("membership-note");
    var membershipStart = document.getElementById("membership-start");
    var generateButton = form.querySelector("button[type='submit']");
    var lastSignature = "";
    var lastCopiedButton = null;
    var copyBusy = false;

    function readOptions() {
      return {
        scene: form.elements.scene.value,
        style: form.elements.style.value,
        camera: form.elements.camera.value,
        detail: form.elements.detail.value,
        idea: document.getElementById("idea").value
      };
    }

    function signature(options) {
      return [options.scene, options.style, options.camera, options.detail, cleanIdea(options.idea)].join("\n");
    }

    function textFrom(element) {
      if (!element) return "";
      if (element.tagName === "TEXTAREA") return element.value;
      return String(element.textContent || "").replace(/^\n+/, "").replace(/\n+$/, "");
    }

    function announce(message) {
      if (!live) return;
      live.textContent = "";
      window.setTimeout(function () {
        live.textContent = message;
      }, 30);
    }

    function resetButton(button) {
      if (!button) return;
      button.textContent = button.getAttribute("data-label") || "Copy";
      button.classList.remove("is-copied", "is-failed");
    }

    function hideGeneratorNote() {
      if (!note) return;
      note.hidden = true;
      note.textContent = "";
      note.classList.remove("is-error");
    }

    function showGeneratorNote(message, isError) {
      if (!note) return;
      note.hidden = false;
      note.textContent = message;
      note.classList.toggle("is-error", Boolean(isError));
    }

    function markButton(button, ok) {
      if (lastCopiedButton && lastCopiedButton !== button) resetButton(lastCopiedButton);
      button.textContent = ok ? "Copied" : "Copy failed";
      button.classList.toggle("is-copied", ok);
      button.classList.toggle("is-failed", !ok);
      lastCopiedButton = button;
    }

    function markLocked(button) {
      if (lastCopiedButton && lastCopiedButton !== button) resetButton(lastCopiedButton);
      button.textContent = "Needs membership";
      button.classList.remove("is-copied");
      button.classList.add("is-failed");
      lastCopiedButton = button;
    }

    function promptIdFor(text) {
      var built = buildPrompt(readOptions()).trim();
      if (text === built) return "gen:" + signature(readOptions());
      return "text:" + text;
    }

    function isPromptText(text) {
      return !!text && text !== PLACEHOLDER_TEXT && text !== LOCKED_TEXT;
    }

    function renderUsage() {
      var sentence = usesSentence();
      var left = usesLeft();
      if (freeUses) {
        freeUses.textContent = sentence;
        freeUses.classList.toggle("is-empty", left === 0);
      }
      if (freeUsesExamples) {
        freeUsesExamples.textContent = sentence;
        freeUsesExamples.classList.toggle("is-empty", left === 0);
      }
      if (membership) membership.hidden = left !== 0;

      var outputText = output.value.trim();
      var outputId = isPromptText(outputText) ? promptIdFor(outputText) : "";
      document.querySelectorAll("[data-copy-target]").forEach(function (button) {
        var target = button.getAttribute("data-copy-target");
        var id = button.id === "copy-prompt" ? outputId : "ex:" + target;
        var gated = left === 0 && !owns(id);
        button.classList.toggle("is-locked", gated);
        button.setAttribute("aria-disabled", gated ? "true" : "false");
      });

      document.querySelectorAll(".example").forEach(function (article) {
        var pre = article.querySelector(".example-prompt");
        if (!pre || !pre.id) return;
        var gated = left === 0 && !owns("ex:" + pre.id);
        article.classList.toggle("is-gated", gated);
        pre.hidden = gated;
        var gateNote = article.querySelector(".example-gated");
        if (!gateNote) {
          gateNote = document.createElement("p");
          gateNote.className = "example-gated";
          gateNote.textContent = "Copying this example needs a monthly membership of $1 USD per month. Checkout is not available yet, so this prompt stays closed.";
          pre.insertAdjacentElement("afterend", gateNote);
        }
        gateNote.hidden = !gated;
      });

      if (generateButton) {
        var generateLocked = left === 0 && !owns("gen:" + signature(readOptions()));
        generateButton.textContent = generateLocked ? "Membership required" : "Generate";
        generateButton.classList.toggle("is-locked", generateLocked);
        generateButton.setAttribute("aria-disabled", generateLocked ? "true" : "false");
      }
    }

    function showBlocked(fromGenerator) {
      renderUsage();
      var message = "Your 3 free uses are gone. A monthly membership of $1 USD per month is required to continue. Checkout is not connected, so this stays locked.";
      if (fromGenerator) showGeneratorNote(message, true);
      announce(message);
      if (!membership || !membershipHeading) return;
      membership.hidden = false;
      membershipHeading.focus({ preventScroll: true });
      membership.scrollIntoView({ block: "nearest" });
    }

    function fallbackCopy(text) {
      return new Promise(function (resolve, reject) {
        var area = document.createElement("textarea");
        area.value = text;
        area.setAttribute("readonly", "");
        area.style.position = "fixed";
        area.style.top = "0";
        area.style.left = "0";
        area.style.opacity = "0";
        document.body.appendChild(area);
        area.focus();
        area.select();
        var ok = false;
        try {
          ok = document.execCommand("copy");
        } catch (error) {
          ok = false;
        }
        document.body.removeChild(area);
        if (ok) resolve();
        else reject(new Error("copy failed"));
      });
    }

    function copyText(text) {
      if (navigator.clipboard && window.isSecureContext) {
        return navigator.clipboard.writeText(text).catch(function () {
          return fallbackCopy(text);
        });
      }
      return fallbackCopy(text);
    }

    function selectSource(element) {
      if (!element) return;
      if (element.tagName === "TEXTAREA") {
        element.focus();
        element.select();
        return;
      }
      var range = document.createRange();
      range.selectNodeContents(element);
      var selection = window.getSelection();
      if (!selection) return;
      selection.removeAllRanges();
      selection.addRange(range);
    }

    function writePrompt(prompt) {
      output.readOnly = false;
      output.value = prompt;
      if (wordCount) wordCount.textContent = wordLabel(prompt);
      lastSignature = signature(readOptions());
      if (stale) stale.hidden = true;
      hideGeneratorNote();
      if (lastCopiedButton && lastCopiedButton.id === "copy-prompt") resetButton(lastCopiedButton);
    }

    function writeLocked() {
      output.readOnly = true;
      output.value = LOCKED_TEXT;
      if (wordCount) wordCount.textContent = "Monthly membership required";
      lastSignature = "";
      if (stale) stale.hidden = true;
      hideGeneratorNote();
    }

    function showPreviewOrLock() {
      var id = "gen:" + signature(readOptions());
      if (owns(id) || usesLeft() > 0) writePrompt(buildPrompt(readOptions()));
      else writeLocked();
    }

    function generateFromUser() {
      var id = "gen:" + signature(readOptions());
      if (take(id) === "blocked") {
        showBlocked(true);
        return false;
      }
      writePrompt(buildPrompt(readOptions()));
      renderUsage();
      return true;
    }

    function onOptionsEdited() {
      if (!lastSignature || !stale) return;
      stale.hidden = signature(readOptions()) === lastSignature;
      renderUsage();
    }

    form.addEventListener("submit", function (event) {
      event.preventDefault();
      var wrote = generateFromUser();
      if (wrote && window.matchMedia("(max-width: 979px)").matches) {
        output.scrollIntoView({ block: "start" });
      }
    });

    form.addEventListener("input", onOptionsEdited);
    form.addEventListener("change", onOptionsEdited);

    var idea = document.getElementById("idea");
    if (idea) {
      idea.addEventListener("keydown", function (event) {
        if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
          event.preventDefault();
          if (typeof form.requestSubmit === "function") form.requestSubmit();
          else generateFromUser();
        }
      });
    }

    output.addEventListener("input", function () {
      hideGeneratorNote();
      if (wordCount && !output.readOnly) wordCount.textContent = wordLabel(output.value);
      if (lastCopiedButton && lastCopiedButton.id === "copy-prompt") resetButton(lastCopiedButton);
      renderUsage();
    });

    document.querySelectorAll("[data-copy-target]").forEach(function (button) {
      button.addEventListener("click", function () {
        if (copyBusy) return;
        var source = document.getElementById(button.getAttribute("data-copy-target"));
        var text = textFrom(source).trim();
        var isGenerator = button.id === "copy-prompt";
        if (!isPromptText(text)) {
          if (text === LOCKED_TEXT || (isGenerator && usesLeft() === 0)) {
            markLocked(button);
            showBlocked(isGenerator);
            return;
          }
          markButton(button, false);
          if (isGenerator) showGeneratorNote("Generate a prompt first.", true);
          announce("Generate a prompt first.");
          return;
        }
        var id = isGenerator ? promptIdFor(text) : "ex:" + button.getAttribute("data-copy-target");
        if (!owns(id) && usesLeft() === 0) {
          markLocked(button);
          showBlocked(isGenerator);
          return;
        }
        var chargedNow = false;
        if (!owns(id)) {
          var result = take(id);
          if (result === "blocked") {
            markLocked(button);
            showBlocked(isGenerator);
            return;
          }
          chargedNow = result === "taken";
        }
        copyBusy = true;
        copyText(text).then(function () {
          copyBusy = false;
          markButton(button, true);
          if (isGenerator) showGeneratorNote("Copied. Paste it into GPT-6.3 Astra.", false);
          else hideGeneratorNote();
          announce(isGenerator ? "Copied the generated prompt." : "Copied the example prompt.");
          renderUsage();
        }).catch(function () {
          copyBusy = false;
          if (chargedNow) refund(id);
          markButton(button, false);
          selectSource(source);
          var message = "Could not copy automatically. The prompt is selected. Press Ctrl+C, or Cmd+C on a Mac.";
          if (isGenerator) showGeneratorNote(message, true);
          announce(message);
          renderUsage();
        });
      });
    });

    if (membershipStart) {
      membershipStart.addEventListener("click", function () {
        if (membershipNote) membershipNote.hidden = false;
        announce("Checkout is not connected. Nothing was charged, and no uses were added.");
      });
    }

    showPreviewOrLock();
    renderUsage();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
