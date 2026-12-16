/* Fills a Blender prompt from the options on the page.
   Everything stays in the browser. This file does not call a server
   except the membership check, which lives in the handlers below.

   Free uses live in localStorage under longlongagi.astra.freeUses.v1.
   A stored id is one generated prompt this browser has already obtained.
   Generating that same combination again does not add another use.
   Copying a published example or a follow-up does not add a use.
   A membership unlock is saved in this browser only after the membership
   server says the email is current, and it is checked again later.
   Editing that saved value, opening checkout, or adding ?paid=1 is not
   a membership. */
(function () {
  "use strict";

  var SCENES = {
    architecture: {
      label: "Architecture",
      defaultSubject: "A two-story courtyard house in warm stone and dark timber, with a shaded gallery and a single tree in the court",
      direction: "Architecture checklist: continuous ground, walls, a floor, a roof or ceiling, and at least one opening. Doors are about 2.1 meters tall. A person should be able to tell which way they would walk in. Do not float the building.",
      check: "Architecture: the building meets the ground, openings are tall enough to walk through, and the camera explains the approach."
    },
    character: {
      label: "Character",
      defaultSubject: "A lone field researcher in a linen coat and boots, standing with a notebook half closed",
      direction: "Character checklist: one figure, one clear pose, and a costume that reads in silhouette. Ground and light are a stage for the figure. Do not bury the pose in scenery, and do not add a second person.",
      check: "Character: the pose and the costume read at a glance, and the figure is not lost in the set."
    },
    vehicle: {
      label: "Vehicle",
      defaultSubject: "A compact electric delivery van with a rounded nose, a sliding side door, and a roof basket",
      direction: "Vehicle checklist: one vehicle, a believable stance on the ground, a cabin or cockpit, and panels that meet on purpose. Show how it sits and how the main masses break. Add a contact shadow.",
      check: "Vehicle: the wheels or landing gear meet the ground, the stance is clear, and the panels line up."
    },
    environment: {
      label: "Environment",
      defaultSubject: "A quiet cedar forest opening onto a pale river bar at early morning, with mist and one fallen log in the foreground",
      direction: "Environment checklist: a foreground object, a middle distance, and a far background. Scale should drop as it recedes. Give the eye one landmark and keep the rest quieter.",
      check: "Environment: foreground, middle distance, and far background are all visible, and one landmark holds the eye."
    },
    "game-props": {
      label: "Game props",
      defaultSubject: "A lantern, a strapped crate, a coil of rope, and a tin cup, laid out as a camp kit",
      direction: "Game-prop checklist: three to six objects that belong in one kit. Shared scale, clear gaps between silhouettes, and a simple ground. Arrange them so each prop can be named at a glance.",
      check: "Game props: each object has its own silhouette, the scales agree, and the objects are not fused into one pile."
    }
  };

  var STYLES = {
    photorealistic: {
      label: "Photorealistic",
      direction: "Photorealistic: use Principled BSDF materials. Vary roughness on surfaces a person would touch. Light the scene with a source that belongs there, such as sun and sky or a practical lamp, and add soft contact shadows. Surfaces should look slightly used. Leave out plastic highlights, a spotless showroom finish, and a second unrelated hero object.",
      check: "Photorealistic: materials are not uniform plastic, and the light could exist in the place."
    },
    "low-poly": {
      label: "Low poly",
      direction: "Low poly: faceted meshes, no subdivision, flat or gently varied colors, and hard edges. The silhouette has to read at a small size. Leave out photo textures, micro-bevels, and realistic wear maps.",
      check: "Low poly: facets stay visible, colors stay flat, and the silhouette reads at a small size."
    },
    stylized: {
      label: "Stylized",
      direction: "Stylized: exaggerate silhouette and color. A short palette and a toon or painterly material are appropriate. Shape matters more than physical accuracy. Leave out photoreal pores, a long list of tiny props, and muddy mixed colors.",
      check: "Stylized: the silhouette is exaggerated and the palette stays short."
    },
    "ink-wash": {
      label: "Ink wash",
      direction: "Ink wash: aim for a sumi-e feeling. Use a near-monochrome ink palette, large empty areas, soft edges, and a few dark accents. Light should feel like paper, not a photo studio. Leave out saturated costume color, a busy background, and hard studio softboxes.",
      check: "Ink wash: the image stays nearly monochrome, with empty space and no studio color."
    },
    "sci-fi": {
      label: "Sci-fi",
      direction: "Sci-fi: hard-surface forms with a readable function, panel lines that follow one logic, and a mix of metal, glass, and matte composite. Use only a few emissive accents. Leave out random greebles on every face, neon on every edge, and fake unreadable sticker text.",
      check: "Sci-fi: panel lines follow one logic, and emissive light is limited to a few accents."
    }
  };

  var CAMERAS = {
    wide: {
      label: "Wide establishing shot",
      direction: "Wide establishing shot: show the subject and its setting. Use a lens around 24 to 35mm. Leave a little open space above the subject. One glance should explain the whole scene.",
      check: "Camera: the whole subject and its setting fit the frame, with a little room above."
    },
    close: {
      label: "Close-up",
      direction: "Close-up: one telling part fills most of the frame. Use a lens around 70 to 100mm and a shallow depth of field. Keep the focal point sharp and let the rest fall off.",
      check: "Camera: one part fills the frame, that part is sharp, and the shot does not pull back to a wide view."
    },
    fly: {
      label: "Fly-through",
      direction: "Fly-through: build a short smooth camera path through the space. The hero frame must show both the subject and the space. Keep the path in the file even if this pass also asks for a still.",
      check: "Camera: the hero frame shows both the subject and the space, and the path is stored in the file."
    },
    isometric: {
      label: "Isometric",
      direction: "Isometric: use an orthographic camera, with no perspective. About 45 degrees of yaw and 35 degrees of elevation. Keep edges parallel, with the whole subject in frame and a margin around it.",
      check: "Camera: the view is orthographic, edges stay parallel, and the whole subject is inside the frame."
    }
  };

  var DETAILS = {
    simple: {
      label: "Simple",
      direction: "Simple: essential forms only. A handful of objects, broad shapes, and one material idea. Stop before ornaments.",
      check: "Detail: the scene stays simple, with no extra ornaments."
    },
    detailed: {
      label: "Detailed",
      direction: "Detailed: add secondary shapes, a few supporting props, and some material variation. The scene should feel considered, not like a bare primitive.",
      check: "Detail: secondary shapes are present, and the scene does not look like a single untouched primitive."
    },
    "extra-high": {
      label: "Extra high",
      direction: "Extra high: push edge wear, layered materials, small fittings, and careful light. Keep the work in one script. Do not split it across files.",
      check: "Detail: wear, fittings, and light are intentional, and the work is still one script."
    }
  };

  var GOALS = {
    still: {
      label: "Still render",
      handoff: "One finished preview image named preview.png.",
      check: "Output: preview.png is one finished still from the camera in the brief.",
      constraints: "- Deliver one still named preview.png. Do not turn this pass into a long animation or a model-file export."
    },
    animation: {
      label: "Short animation",
      handoff: "A 2-second move at 24 fps, frames 1 to 48, plus a still of the clearest frame.",
      check: "Output: the file stores frames 1 to 48 at 24 fps, and preview.png is the clearest frame of that move.",
      constraints: "- Deliver frames 1 to 48 at 24 fps inside the file. preview.png is the hero frame, not a substitute for the move."
    },
    walkable: {
      label: "Walkable scene",
      handoff: "A space the camera can move through at eye height, plus a still from that height.",
      check: "Output: the camera can sit at about 1.6 meters on a continuous floor, and preview.png is that view unless the brief also names a different hero frame.",
      constraints: "- Deliver a continuous floor and a clear path. Eye height is about 1.6 meters. Openings a person passes through are about 2.1 meters high."
    },
    glb: {
      label: "Export GLB",
      handoff: "A scene.glb from Blender's built-in glTF exporter, plus a still of the same asset.",
      check: "Output: scene.glb exists, uses named materials, and preview.png shows those same materials rather than a compositor-only look.",
      constraints: "- Deliver scene.glb and preview.png. Use meters, applied scale, and named Principled BSDF materials. Use Blender's built-in glTF exporter, not a third-party add-on."
    }
  };

  var CONNECTIONS = {
    background: {
      label: "Background script",
      jobLine: "Write scene.py and run it with Blender in the background.",
      constraints: "- Do not ask the user to click through the Blender window. Drive this pass with the script and the command."
    },
    mcp: {
      label: "Live MCP",
      jobLine: "Edit the Blender file that is already open and connected.",
      constraints: "- Do not stop after pasting a script for the user to run. Change the open scene first. Save a script only as a backup that can rebuild the same result."
    }
  };

  function cleanField(value, max) {
    var text = String(value || "").replace(/\u0000/g, "").replace(/\s+/g, " ").trim();
    if (text.length > max) text = text.slice(0, max).trim();
    return text;
  }

  function pick(table, key, fallbackKey) {
    return table[key] || table[fallbackKey];
  }

  function goalId(value) {
    return GOALS[value] ? value : "still";
  }

  function connectionId(value) {
    return CONNECTIONS[value] ? value : "background";
  }

  function cameraMoveNote(cameraKey) {
    if (cameraKey === "fly") {
      return "The fly-through path is the move. Frame 24 should be the clearest view of both the subject and the space.";
    }
    if (cameraKey === "isometric") {
      return "Keep the camera orthographic for the whole move. A slow truck or a small turn is enough. Do not switch to perspective.";
    }
    if (cameraKey === "close") {
      return "Use a very small push that keeps the same focal part sharp and inside the frame. Do not pull back to a wide shot.";
    }
    return "Drift slowly enough that the whole subject stays in frame from frame 1 through frame 48.";
  }

  function backgroundCommand() {
    return "Run Blender with no window: blender --background --python scene.py\nIf blender is not on your PATH, call the Blender program by its path. On macOS that is often /Applications/Blender.app/Contents/MacOS/Blender --background --python scene.py\nA normal Python interpreter is not a substitute. The script has to run inside Blender.";
  }

  function stepsFor(goalKey, connectionKey, cameraKey) {
    var move = cameraMoveNote(cameraKey);
    if (goalKey === "animation" && connectionKey === "background") {
      return [
        "1. Build the whole scene in one script, scene.py. Delete the default cube, light, and camera first. Set 24 fps and frames 1 to 48.",
        "2. Animate a slow 2-second move. " + move + " Save that hero frame as preview.png, and save the file as scene.blend from the script.",
        "3. " + backgroundCommand(),
        "4. Open preview.png. Then render three proof frames only, using Blender's background flags: blender -b scene.blend -o //proof_ -f 1",
        "   Run that again for frame 24 and frame 48. Do not render all 48 frames at final quality until those three look right.",
        "5. Fix pops, sliding, and exposure jumps in the script. Stop when the hero frame and the two ends agree.",
        "6. Reply with the script, the frame range, the hero frame number, the exact commands, and what you changed after each proof."
      ].join("\n");
    }
    if (goalKey === "animation" && connectionKey === "mcp") {
      return [
        "1. In the open, connected Blender, delete the default cube, light, and camera, then build this scene. Set 24 fps and frames 1 to 48.",
        "2. Animate a slow 2-second move. " + move + " Scrub to the hero frame and capture a preview.",
        "3. Check frame 1, frame 24, and frame 48 in the open file. Fix pops, sliding, and exposure jumps there.",
        "4. Save the .blend. Also write scene.py that rebuilds the same move, so the animation is not trapped in the session.",
        "5. If the MCP connection is not actually available, say so, then fall back to one background script and the command blender --background --python scene.py.",
        "6. Reply with the frame range, the hero frame, what you changed after each look, and where the .blend and script were saved."
      ].join("\n");
    }
    if (goalKey === "walkable" && connectionKey === "background") {
      return [
        "1. Build a space a person could move through. Continuous floor, no gap at doorways, openings about 2.1 meters high, eye line about 1.6 meters.",
        "2. Put a camera on that path at about 1.6 meters. preview.png is what that person sees. " + walkableCameraNote(cameraKey),
        "3. One script, scene.py, builds the scene from an empty file and saves preview.png.",
        "4. " + backgroundCommand(),
        "5. Open preview.png. Check the floor under the camera, the height of openings, and anything intersecting the path.",
        "6. Edit the script and render again. Stop when a person could move along the path without hitting the set.",
        "7. Reply with the script, the exact command, and where the clear path is."
      ].join("\n");
    }
    if (goalKey === "walkable" && connectionKey === "mcp") {
      return [
        "1. In the open, connected Blender, build a space with a continuous floor and openings about 2.1 meters high. Delete the default cube, light, and camera first.",
        "2. Move the view to about 1.6 meters on a clear path and capture that view as the check. " + walkableCameraNote(cameraKey),
        "3. Fix anything that blocks the path or breaks the scale. Do this in the open scene.",
        "4. Save the .blend, and write scene.py that rebuilds the same space.",
        "5. If the MCP connection is not actually available, say so, then fall back to one background script and the command blender --background --python scene.py.",
        "6. Reply with where you placed the eye-height camera, what was blocking the path, and the file paths you saved."
      ].join("\n");
    }
    if (goalKey === "glb" && connectionKey === "background") {
      return [
        "1. Model in meters in one script, scene.py. Delete the default cube, light, and camera first. Apply object scale so objects are 1, 1, 1 before export. Name every material. Use Principled BSDF. Do not put the important color only in the compositor.",
        "2. Export with Blender's built-in glTF exporter: bpy.ops.export_scene.gltf(filepath=\"scene.glb\", export_format=\"GLB\"). Include the meshes and materials. Also render the brief's camera to preview.png.",
        "3. " + backgroundCommand(),
        "4. Confirm scene.glb exists and is not an empty file. Compare preview.png with the materials in the export. If the preview looks right only because of a light trick the GLB cannot store, move that look onto the materials and export again.",
        "5. Reply with the script, the exact command, the GLB path, and anything you left in the .blend on purpose, such as a camera path the GLB does not need."
      ].join("\n");
    }
    if (goalKey === "glb" && connectionKey === "mcp") {
      return [
        "1. In the open, connected Blender, build the asset in meters. Delete the default cube first. Apply scale, name the materials, and use Principled BSDF.",
        "2. Capture a preview from the brief's camera. Fix the mesh before you export. Do not hide a bad silhouette behind a compositor effect.",
        "3. Export scene.glb with Blender's built-in glTF exporter (bpy.ops.export_scene.gltf, format GLB). Then save the .blend and a scene.py that repeats the export.",
        "4. If the MCP connection is not actually available, say so, then fall back to one background script and the command blender --background --python scene.py.",
        "5. Reply with the GLB path, what you checked on the mesh, and where the backup script was saved."
      ].join("\n");
    }
    if (connectionKey === "mcp") {
      return [
        "1. Use the Blender window that is already open and connected. Delete the default cube, light, and camera, then build this scene in that file. Set the camera to the brief.",
        "2. Render or capture one preview from that camera. Do not ask for a background command unless the connection is down.",
        "3. Look at the preview. Fix silhouette, scale, materials, light, and camera in the open scene.",
        "4. Save the .blend. Also write scene.py that rebuilds the same still, so the result is not trapped in the session.",
        "5. If the MCP connection is not actually available, say so, then fall back to one background script and the command blender --background --python scene.py.",
        "6. Reply with what you changed after each look, and the paths of the .blend and the script."
      ].join("\n");
    }
    return [
      "1. Start from an empty file. Delete the default cube, light, and camera, then build the whole scene in one script named scene.py. Set the camera to the brief and save a single still as preview.png.",
      "2. " + backgroundCommand(),
      "3. Open preview.png. Judge the silhouette, the scale, the materials, the light, and whether the camera matches the brief.",
      "4. Edit the script and render again. Do not keep stacking broken changes. Stop when the still looks finished.",
      "5. Reply with the final script, the exact command, and a short note of what you changed after each preview."
    ].join("\n");
  }

  function walkableCameraNote(cameraKey) {
    if (cameraKey === "isometric" || cameraKey === "close") {
      return "The brief also asks for a " + (CAMERAS[cameraKey] ? CAMERAS[cameraKey].label.toLowerCase() : "specific camera") + ". Build the walkable space anyway. Say which image is the eye-height check and which image is the hero.";
    }
    if (cameraKey === "fly") {
      return "You may keep a short path, but the check image is the eye-height frame, not a bird's-eye poster.";
    }
    return "This is not a bird's-eye poster.";
  }

  function buildPrompt(options) {
    options = options || {};
    var scene = pick(SCENES, options.scene, "architecture");
    var style = pick(STYLES, options.style, "photorealistic");
    var camera = pick(CAMERAS, options.camera, "wide");
    var detail = pick(DETAILS, options.detail, "detailed");
    var goalKey = goalId(options.goal);
    var connectionKey = connectionId(options.connection);
    var goal = GOALS[goalKey];
    var connection = CONNECTIONS[connectionKey];
    var idea = cleanField(options.idea, 800);
    var avoid = cleanField(options.avoid, 400);
    var subject = idea || scene.defaultSubject;
    var cameraKey = CAMERAS[options.camera] ? options.camera : "wide";
    var opening = connectionKey === "mcp"
      ? "You are GPT-6.3 Astra. Build this in the Blender file that is already open and connected over MCP. Look at that session, then revise the open scene until it matches this brief. Keep Blender open while you work."
      : "You are GPT-6.3 Astra. Write one Blender Python script and run it with Blender in the background, with no window. Look at the saved preview, then revise the script until it matches this brief.";
    var lines = [
      opening,
      "",
      "Job",
      "- Output: " + goal.label + ". " + goal.handoff,
      "- Connection: " + connection.label + ". " + connection.jobLine,
      "- Scene type: " + scene.label,
      "- Subject: " + subject,
      "- Visual style: " + style.label,
      "- Camera: " + camera.label,
      "- Detail level: " + detail.label
    ];
    if (idea) {
      lines.push("- The subject line is the user's idea. Do not replace it with a different subject.");
    }
    if (avoid) {
      lines.push("");
      lines.push("Leave out");
      lines.push(avoid);
      lines.push("Treat that leave-out line as a hard limit. If it conflicts with an example below, the leave-out line wins.");
    }
    lines.push("");
    lines.push("How to build it");
    lines.push(scene.direction);
    lines.push(style.direction);
    lines.push(camera.direction);
    lines.push(detail.direction);
    lines.push("Use only Blender's built-in Python API, bpy. Do not download add-ons, images, or models.");
    lines.push("");
    lines.push("What you must do");
    lines.push(stepsFor(goalKey, connectionKey, cameraKey));
    lines.push("");
    lines.push("Check before you stop");
    lines.push(scene.check);
    lines.push(style.check);
    lines.push(camera.check);
    lines.push(detail.check);
    lines.push(goal.check);
    lines.push("");
    lines.push("Constraints");
    lines.push(goal.constraints);
    lines.push(connection.constraints);
    lines.push("- Use metric units and a believable size for this subject.");
    return lines.join("\n");
  }

  function shortSubject(options) {
    var scene = pick(SCENES, options.scene, "architecture");
    var idea = cleanField(options.idea, 800);
    var subject = idea || scene.defaultSubject;
    if (subject.length > 160) return subject.slice(0, 157).trim() + "...";
    return subject;
  }

  function leaveOutSentence(options) {
    var extra = cleanField(options.avoid, 400);
    if (!extra) return "";
    return "Still leave out: " + extra + ".";
  }

  function withLeaveOut(text, options) {
    var extra = leaveOutSentence(options);
    if (!extra) return text;
    return text + "\n\n" + extra;
  }

  function buildFollowUps(options) {
    options = options || {};
    var scene = pick(SCENES, options.scene, "architecture");
    var style = pick(STYLES, options.style, "photorealistic");
    var camera = pick(CAMERAS, options.camera, "wide");
    var detail = pick(DETAILS, options.detail, "detailed");
    var goalKey = goalId(options.goal);
    var connectionKey = connectionId(options.connection);
    var goal = GOALS[goalKey];
    var subject = shortSubject(options);
    var styleKey = STYLES[options.style] ? options.style : "photorealistic";
    var cameraKey = CAMERAS[options.camera] ? options.camera : "wide";
    var detailKey = DETAILS[options.detail] ? options.detail : "detailed";
    var misses = {
      architecture: "a floating floor, doors at the wrong height, or no way to tell how a person would walk in",
      character: "a stiff mannequin, the face turned away, or the costume lost in the background",
      vehicle: "wheels intersecting the ground, no readable stance, or panels that do not line up",
      environment: "a flat backdrop, no foreground, or a landmark lost in noise",
      "game-props": "objects at different scales, one fused pile, or silhouettes that merge"
    };
    var sceneKey = SCENES[options.scene] ? options.scene : "architecture";
    var editLine = connectionKey === "mcp"
      ? "Edit the open Blender scene through the connection you already have."
      : "Edit the script and render again with Blender in background mode.";
    var light = {
      photorealistic: "Keep the subject. Replace flat even light with one sun or one practical lamp, a softer fill, and a contact shadow under the subject. Name the light direction. Render the same camera. Do not add objects.",
      "low-poly": "Keep the faceted shapes. Use one directional light and a simple hard shadow. Do not add an HDRI look, photo textures, or soft studio beauty light. Render the same camera.",
      stylized: "Keep the exaggerated shapes. Use one strong key light and keep the light inside the short color palette. Do not flatten the scene with even ambient light. Render the same camera.",
      "ink-wash": "Keep the ink palette. Light the subject like paper and brush: a broad quiet tone and one darker accent. Remove studio softboxes and colored rim lights. Render the same camera.",
      "sci-fi": "Keep the design. Light it with a small number of practical strips and one rim light. Leave most edges dark. Do not put neon on every panel. Render the same camera."
    };
    var wear;
    if (styleKey === "low-poly" || detailKey === "simple") {
      wear = "Keep the same objects and the simple shapes. Add wear only as a few color breaks on the edges and one chipped corner. Do not add photo grime, scratch maps, or extra parts. Render the same camera.";
    } else if (styleKey === "ink-wash") {
      wear = "Do not add physical grime. Add wear as a dry-brush edge and a slightly broken ink line on one part of the subject. Keep the empty background. Render the same camera.";
    } else {
      wear = "Keep the same objects. Add signs of use: edge wear, a scuff, dust in a corner, and one material that is not brand new. Do not add a new hero object. Render the same camera.";
    }
    var moveWhy = "Send this when the still looks acceptable and you want a two-second move.";
    var move;
    if (goalKey === "animation") {
      moveWhy = "Send this when a move already exists and it is hard to read.";
      move = "The scene already has a move. Make it slower and easier to read. Keep 24 fps and frames 1 to 48. The subject must stay understandable on frame 1, frame 24, and frame 48. Render those three frames. Do not add a second camera move.";
    } else if (cameraKey === "isometric") {
      move = "Add a 2-second orthographic move, frames 1 to 48 at 24 fps. Truck or rotate slightly, and keep the camera orthographic so the edges stay parallel. Render frame 1 and frame 48. Do not switch to perspective.";
    } else if (cameraKey === "close") {
      move = "Add a very short push, frames 1 to 48 at 24 fps, that keeps the same focal part sharp and inside the frame. Render frame 1 and frame 48. Do not pull back to a wide shot.";
    } else {
      move = "Add a slow 2-second camera move, frames 1 to 48 at 24 fps, that keeps the whole subject in frame. Render frame 1 and frame 48. Do not change the subject while you add the move.";
    }
    var smaller = {
      still: "the light direction",
      animation: "the speed of the existing move",
      walkable: "the camera height, back toward 1.6 meters",
      glb: "the material names and the scale, then export scene.glb again"
    };
    var fix = [
      "Look at the latest render. The subject is: " + subject + ".",
      "It should read as " + style.label.toLowerCase() + ", from a " + camera.label.toLowerCase() + ", with " + detail.label.toLowerCase() + " detail. The output goal is " + goal.label.toLowerCase() + ".",
      "Name the three biggest problems. For this kind of scene, check first for " + misses[sceneKey] + ".",
      "Fix only those problems. Do not add a new subject, and do not start from an empty file unless the current scene cannot be saved.",
      editLine,
      "Render the same camera again. Stop when those three problems are gone."
    ].join("\n");
    var recover = [
      "The last change made this scene worse. The subject is: " + subject + ".",
      "Restore the previous version that still matched the brief before you try again. Name what broke.",
      "Then make one smaller change only: " + smaller[goalKey] + ". Render once and compare it with the restored version.",
      "If the new render is worse, keep the restored version and stop.",
      editLine
    ].join("\n");
    return [
      {
        id: "fu-fix",
        title: "Fix what looks wrong",
        why: "Send this when the render misses the brief.",
        text: withLeaveOut(fix, options)
      },
      {
        id: "fu-light",
        title: "Improve the lighting",
        why: "Send this when the shapes are right and the light is flat or confusing.",
        text: withLeaveOut("The subject is: " + subject + ".\n" + light[styleKey], options)
      },
      {
        id: "fu-wear",
        title: "Add wear and detail",
        why: "Send this when the scene looks new and unused.",
        text: withLeaveOut("The subject is: " + subject + ".\n" + wear, options)
      },
      {
        id: "fu-move",
        title: "Make a short camera move",
        why: moveWhy,
        text: withLeaveOut("The subject is: " + subject + ".\n" + move, options)
      },
      {
        id: "fu-recover",
        title: "Recover from a bad pass",
        why: "Send this when the latest change made the scene worse.",
        text: withLeaveOut(recover, options)
      }
    ];
  }

  function optionSummary(options) {
    var scene = pick(SCENES, options.scene, "architecture");
    var style = pick(STYLES, options.style, "photorealistic");
    var camera = pick(CAMERAS, options.camera, "wide");
    var detail = pick(DETAILS, options.detail, "detailed");
    var goal = GOALS[goalId(options.goal)];
    var connection = CONNECTIONS[connectionId(options.connection)];
    var extras = [];
    if (cleanField(options.idea, 800)) extras.push("your idea");
    if (cleanField(options.avoid, 400)) extras.push("a leave-out line");
    var extra = extras.length ? " Includes " + extras.join(" and ") + "." : "";
    return goal.label + " · " + connection.label + " · " + scene.label + " · " + style.label + " · " + camera.label + " · " + detail.label + "." + extra;
  }

  function wordCount(text) {
    return text.trim() ? text.trim().split(/\s+/).length : 0;
  }

  if (typeof document === "undefined") {
    globalThis.buildAstraPrompt = buildPrompt;
    globalThis.buildAstraFollowUps = buildFollowUps;
    globalThis.astraOptionSummary = optionSummary;
    return;
  }

  var FREE_LIMIT = 3;
  var STORAGE_KEY = "longlongagi.astra.freeUses.v1";
  var MEMBER_KEY = "longlongagi.astra.membership.v1";
  var RECHECK_AFTER_MS = 12 * 60 * 60 * 1000;
  var MAX_MEMBER_AGE_MS = 24 * 60 * 60 * 1000;
  var PLACEHOLDER_TEXT = "Press Generate to write your prompt.";
  var LOCKED_TEXT = "Your 3 free uses are gone. A monthly membership of $1 USD per month is required before a new prompt can be written here. Example prompts and follow-up prompts on this page can still be copied.";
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

  function apiBase() {
    var value = typeof window.ASTRA_MEMBERSHIP_API === "string" ? window.ASTRA_MEMBERSHIP_API.trim() : "";
    if (!value) return "";
    return value.replace(/\/+$/, "");
  }

  function readMemberRecord() {
    try {
      var parsed = JSON.parse(window.localStorage.getItem(MEMBER_KEY) || "null");
      if (!parsed || parsed.v !== 1 || parsed.member !== true) return null;
      if (typeof parsed.email !== "string" || typeof parsed.checkedAt !== "number") return null;
      return parsed;
    } catch (error) {
      return null;
    }
  }

  function isMember() {
    var record = readMemberRecord();
    if (!record || !apiBase()) return false;
    return Date.now() - record.checkedAt <= MAX_MEMBER_AGE_MS;
  }

  function saveMember(email) {
    try {
      window.localStorage.setItem(MEMBER_KEY, JSON.stringify({
        v: 1,
        member: true,
        email: String(email || "").trim().toLowerCase(),
        checkedAt: Date.now()
      }));
    } catch (error) {
      return;
    }
  }

  function clearMember() {
    try {
      window.localStorage.removeItem(MEMBER_KEY);
    } catch (error) {
      return;
    }
  }

  function usesSentence() {
    if (isMember()) return "Membership is active in this browser.";
    var left = usesLeft();
    if (left === 0) {
      return "You have no free uses left. A monthly membership of $1 USD per month is required to generate another prompt.";
    }
    if (left === 1) return "You have 1 free use left.";
    return "You have " + left + " free uses left.";
  }

  function askServer(email) {
    var base = apiBase();
    if (!base) return Promise.resolve({ state: "unconfigured" });
    return fetch(base + "/v1/membership", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: email })
    }).then(function (response) {
      if (!response.ok) return { state: "error" };
      return response.json().then(function (body) {
        if (body && body.member === true && !body.error) return { state: "member" };
        if (body && body.member === false && !body.error) return { state: "no" };
        return { state: "error" };
      });
    }).catch(function () {
      return { state: "error" };
    });
  }

  function init() {
    var form = document.getElementById("prompt-form");
    var output = document.getElementById("prompt-output");
    var wordCountEl = document.getElementById("word-count");
    var promptSummary = document.getElementById("prompt-summary");
    var optionSummaryEl = document.getElementById("option-summary");
    var stale = document.getElementById("stale-note");
    var note = document.getElementById("generator-copy-note");
    var live = document.getElementById("copy-status");
    var followGrid = document.getElementById("follow-grid");
    if (!form || !output) return;

    var freeUses = document.getElementById("free-uses");
    var membership = document.getElementById("membership");
    var membershipHeading = document.getElementById("membership-heading");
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
        goal: form.elements.goal.value,
        connection: form.elements.connection.value,
        idea: document.getElementById("idea").value,
        avoid: document.getElementById("avoid").value
      };
    }

    function signature(options) {
      return [
        options.scene,
        options.style,
        options.camera,
        options.detail,
        options.goal,
        options.connection,
        cleanField(options.idea, 800),
        cleanField(options.avoid, 400)
      ].join("\n");
    }

    function textFrom(element) {
      if (!element) return "";
      if (element.tagName === "TEXTAREA" || element.tagName === "INPUT") return element.value;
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
      if (!button || !button.isConnected) return;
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

    function renderFollowUps(options) {
      if (!followGrid) return;
      var items = buildFollowUps(options);
      followGrid.replaceChildren();
      items.forEach(function (item) {
        var article = document.createElement("article");
        article.className = "follow-card";

        var top = document.createElement("div");
        top.className = "example-top";

        var heading = document.createElement("h3");
        heading.textContent = item.title;

        var button = document.createElement("button");
        button.className = "btn btn-ghost";
        button.type = "button";
        button.textContent = "Copy";
        button.setAttribute("data-copy-target", item.id);
        button.setAttribute("data-copy-free", "1");
        button.setAttribute("data-copy-kind", "follow-up");
        button.setAttribute("data-label", "Copy");
        button.setAttribute("aria-label", "Copy follow-up: " + item.title);

        top.appendChild(heading);
        top.appendChild(button);

        var why = document.createElement("p");
        why.className = "purpose";
        var kicker = document.createElement("span");
        kicker.className = "kicker";
        kicker.textContent = "Send this next";
        why.appendChild(kicker);
        why.appendChild(document.createTextNode(" " + item.why));

        var pre = document.createElement("pre");
        pre.className = "example-prompt";
        pre.id = item.id;
        pre.textContent = item.text;

        article.appendChild(top);
        article.appendChild(why);
        article.appendChild(pre);
        followGrid.appendChild(article);
      });
    }

    function renderOptionSummary() {
      if (!optionSummaryEl) return;
      optionSummaryEl.textContent = "Selected now: " + optionSummary(readOptions());
    }

    function renderUsage() {
      var sentence = usesSentence();
      var left = usesLeft();
      var member = isMember();
      var blocked = left === 0 && !member;
      if (freeUses) {
        freeUses.textContent = sentence;
        freeUses.classList.toggle("is-empty", blocked);
      }
      if (membership) membership.hidden = !blocked;

      var outputText = output.value.trim();
      var outputId = isPromptText(outputText) ? promptIdFor(outputText) : "";
      document.querySelectorAll("[data-copy-target]").forEach(function (button) {
        if (button.hasAttribute("data-copy-free")) {
          button.classList.remove("is-locked");
          button.setAttribute("aria-disabled", "false");
          return;
        }
        var id = button.id === "copy-prompt" ? outputId : "ex:" + button.getAttribute("data-copy-target");
        var gated = blocked && !owns(id);
        button.classList.toggle("is-locked", gated);
        button.setAttribute("aria-disabled", gated ? "true" : "false");
      });

      if (generateButton) {
        var generateLocked = blocked && !owns("gen:" + signature(readOptions()));
        generateButton.textContent = generateLocked ? "Membership required" : "Generate";
        generateButton.classList.toggle("is-locked", generateLocked);
        generateButton.setAttribute("aria-disabled", generateLocked ? "true" : "false");
      }
    }

    function showBlocked(fromGenerator) {
      renderUsage();
      var message = "Your 3 free uses are gone. A monthly membership of $1 USD per month is required to generate or copy a new prompt. Examples and follow-ups stay free to copy.";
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
      if (element.tagName === "TEXTAREA" || element.tagName === "INPUT") {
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

    function wordLabel(text, mode) {
      var count = wordCount(text);
      var words = count === 1 ? "1 word" : count + " words";
      if (mode === "preview") return words + ". Preview, not counted yet.";
      return words + ", ready to paste.";
    }

    function writePrompt(prompt, mode) {
      output.readOnly = false;
      output.value = prompt;
      var options = readOptions();
      lastSignature = signature(options);
      if (wordCountEl) wordCountEl.textContent = wordLabel(prompt, mode);
      if (promptSummary) promptSummary.textContent = optionSummary(options);
      if (stale) stale.hidden = true;
      hideGeneratorNote();
      renderFollowUps(options);
      renderOptionSummary();
      if (lastCopiedButton && lastCopiedButton.id === "copy-prompt") resetButton(lastCopiedButton);
    }

    function writeLocked() {
      output.readOnly = true;
      output.value = LOCKED_TEXT;
      if (wordCountEl) wordCountEl.textContent = "Monthly membership required";
      if (promptSummary) promptSummary.textContent = "A new prompt needs a membership. Follow-ups below stay free to copy.";
      lastSignature = "";
      if (stale) stale.hidden = true;
      hideGeneratorNote();
      renderFollowUps(readOptions());
      renderOptionSummary();
    }

    function showPreviewOrLock() {
      var id = "gen:" + signature(readOptions());
      if (owns(id) || usesLeft() > 0 || isMember()) {
        writePrompt(buildPrompt(readOptions()), owns(id) || isMember() ? "ready" : "preview");
      } else {
        writeLocked();
      }
    }

    function syncPromptAccess() {
      var id = "gen:" + signature(readOptions());
      var open = owns(id) || usesLeft() > 0 || isMember();
      if (open) {
        if (output.readOnly || output.value === LOCKED_TEXT) writePrompt(buildPrompt(readOptions()), "ready");
        return;
      }
      if (output.value !== LOCKED_TEXT) writeLocked();
    }

    function generateFromUser() {
      var id = "gen:" + signature(readOptions());
      if (!owns(id) && !isMember() && take(id) === "blocked") {
        showBlocked(true);
        return false;
      }
      writePrompt(buildPrompt(readOptions()), "ready");
      renderUsage();
      return true;
    }

    function onOptionsEdited() {
      renderOptionSummary();
      if (output.value === LOCKED_TEXT || output.value === PLACEHOLDER_TEXT) {
        renderFollowUps(readOptions());
      }
      if (lastSignature && stale) {
        var changed = signature(readOptions()) !== lastSignature;
        var blockedNew = usesLeft() === 0 && !isMember() && !owns("gen:" + signature(readOptions()));
        stale.hidden = !changed;
        if (changed && blockedNew) {
          stale.textContent = "You changed the options. A membership is required before this new combination can be generated. Examples and follow-ups stay free to copy.";
        } else if (changed) {
          stale.textContent = "You changed the options. Press Generate to refresh the prompt and the follow-ups.";
        }
      }
      renderUsage();
    }

    function withFreshMembership() {
      var record = readMemberRecord();
      if (!record || !apiBase()) return Promise.resolve();
      if (Date.now() - record.checkedAt < RECHECK_AFTER_MS) return Promise.resolve();
      return recheck(record.email);
    }

    function recheck(email) {
      return askServer(email).then(function (result) {
        if (result.state === "member") saveMember(email);
        else if (result.state === "no") clearMember();
        else if (!isMember()) clearMember();
        syncPromptAccess();
        renderUsage();
        return result;
      });
    }

    form.addEventListener("submit", function (event) {
      event.preventDefault();
      withFreshMembership().then(function () {
        var wrote = generateFromUser();
        if (wrote && window.matchMedia("(max-width: 979px)").matches) {
          output.scrollIntoView({ block: "start" });
        }
      });
    });

    form.addEventListener("input", onOptionsEdited);
    form.addEventListener("change", onOptionsEdited);

    [document.getElementById("idea"), document.getElementById("avoid")].forEach(function (field) {
      if (!field) return;
      field.addEventListener("keydown", function (event) {
        if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
          event.preventDefault();
          if (typeof form.requestSubmit === "function") form.requestSubmit();
          else withFreshMembership().then(function () { generateFromUser(); });
        }
      });
    });

    output.addEventListener("input", function () {
      hideGeneratorNote();
      if (wordCountEl && !output.readOnly) wordCountEl.textContent = wordLabel(output.value, "ready");
      if (lastCopiedButton && lastCopiedButton.id === "copy-prompt") resetButton(lastCopiedButton);
      renderUsage();
    });

    function copyFree(button) {
      var source = document.getElementById(button.getAttribute("data-copy-target"));
      var text = textFrom(source).trim();
      var kind = button.getAttribute("data-copy-kind") || "follow-up";
      if (!text) {
        markButton(button, false);
        announce("Nothing to copy.");
        return;
      }
      copyBusy = true;
      copyText(text).then(function () {
        copyBusy = false;
        markButton(button, true);
        announce(kind === "example" ? "Copied the example prompt." : "Copied the follow-up prompt.");
      }).catch(function () {
        copyBusy = false;
        markButton(button, false);
        selectSource(source);
        announce("Could not copy automatically. The prompt is selected. Press Ctrl+C, or Cmd+C on a Mac.");
      });
    }

    function copyGenerated(button) {
      var source = document.getElementById(button.getAttribute("data-copy-target"));
      var text = textFrom(source).trim();
      if (!isPromptText(text)) {
        if (!isMember() && (text === LOCKED_TEXT || usesLeft() === 0)) {
          markLocked(button);
          showBlocked(true);
          return;
        }
        markButton(button, false);
        showGeneratorNote("Generate a prompt first.", true);
        announce("Generate a prompt first.");
        return;
      }
      var id = promptIdFor(text);
      if (!owns(id) && !isMember() && usesLeft() === 0) {
        markLocked(button);
        showBlocked(true);
        return;
      }
      var chargedNow = false;
      if (!owns(id) && !isMember()) {
        var result = take(id);
        if (result === "blocked") {
          markLocked(button);
          showBlocked(true);
          return;
        }
        chargedNow = result === "taken";
      }
      copyBusy = true;
      copyText(text).then(function () {
        copyBusy = false;
        markButton(button, true);
        showGeneratorNote("Copied. Paste it into GPT-6.3 Astra.", false);
        if (wordCountEl && !output.readOnly) wordCountEl.textContent = wordLabel(text, "ready");
        announce("Copied the generated prompt.");
        renderUsage();
      }).catch(function () {
        copyBusy = false;
        if (chargedNow) refund(id);
        markButton(button, false);
        selectSource(source);
        var message = "Could not copy automatically. The prompt is selected. Press Ctrl+C, or Cmd+C on a Mac.";
        showGeneratorNote(message, true);
        announce(message);
        renderUsage();
      });
    }

    document.addEventListener("click", function (event) {
      var button = event.target.closest("button[data-copy-target]");
      if (!button || copyBusy) return;
      withFreshMembership().then(function () {
        if (copyBusy) return;
        if (button.hasAttribute("data-copy-free")) copyFree(button);
        else copyGenerated(button);
      });
    });

    var checkForm = document.getElementById("membership-check-form");
    var emailInput = document.getElementById("membership-email");
    var checkButton = checkForm ? checkForm.querySelector("button[type='submit']") : null;
    var checkResult = document.getElementById("membership-result");

    function showCheckResult(message, isError) {
      if (!checkResult) return;
      checkResult.hidden = false;
      checkResult.textContent = message;
      checkResult.classList.toggle("is-error", Boolean(isError));
      checkResult.classList.toggle("is-ok", !isError);
    }

    if (checkForm) {
      checkForm.addEventListener("submit", function (event) {
        event.preventDefault();
        var email = emailInput ? emailInput.value.trim() : "";
        if (!email) {
          showCheckResult("Enter the email address from your Waffo payment.", true);
          return;
        }
        if (!apiBase()) {
          clearMember();
          syncPromptAccess();
          renderUsage();
          showCheckResult("The membership check is not connected on this page yet, so this cannot confirm a payment or add uses.", true);
          return;
        }
        if (checkButton) checkButton.disabled = true;
        askServer(email).then(function (result) {
          if (checkButton) checkButton.disabled = false;
          if (result.state === "member") {
            saveMember(email);
            showCheckResult("Membership confirmed for this browser. You can keep generating and copying prompts.", false);
          } else if (result.state === "no") {
            var stored = readMemberRecord();
            if (!stored || stored.email === email.toLowerCase()) clearMember();
            showCheckResult("That email does not have a current membership for this generator.", true);
          } else {
            if (!isMember()) clearMember();
            showCheckResult("The membership check could not be completed. No uses were added.", true);
          }
          syncPromptAccess();
          renderUsage();
        });
      });
    }

    document.addEventListener("visibilitychange", function () {
      if (document.visibilityState !== "visible") return;
      var record = readMemberRecord();
      if (!record || !apiBase()) return;
      if (Date.now() - record.checkedAt < 60 * 60 * 1000) return;
      recheck(record.email);
    });

    showPreviewOrLock();
    renderUsage();
    var storedMember = readMemberRecord();
    if (storedMember && apiBase()) recheck(storedMember.email);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
