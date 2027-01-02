# Larry Comic Studio

This GPL-3.0 fork of [Starkpt's Comic Studio](https://github.com/Starkpt/comfyui-comic-studio) adds **Story to page** to the existing ComfyUI editor. Changes dated 2026-12-31. The story workflow draws inspiration from [Comic Studio AI](https://github.com/RobinaMirbahar/Comic-Studio-Ai). All artwork uses the existing ComfyUI pipeline.

Install this fork **in place of** the upstream custom node using the installation instructions below. Running both registers duplicate routes. Restart ComfyUI and open http://127.0.0.1:8188/comic. Create or open a project, then choose **Story to page**.

1. **Source** — Paste an idea or prose, dictate, or choose **Load books** to select a Larry scene or chapter. **Connections** opens the Larry and AI provider settings.
2. **Cast & style** — Choose a format, 1–6 panels per page and optional cast references. **Build storyboard** splits prose locally and extracts the first double-quoted line per shot. A short scene can produce fewer shots. **Adapt to one page with AI** can expand an idea or condense a long scene into the requested count. Long passages exceed the local single-page limit. Use Chapter for a multi-page draft, or write your own numbered shots, one per line, such as `1. Wide view of the station. | Welcome aboard.` Leave the part after the bar empty for silence. For consistent characters, attach cast references and repeat visual details in each shot. Local planning preserves prose, so shorten each shot into a visual action before appending (500 characters maximum).
3. **Storyboard** — Click a frame in the preview to edit its shot. Check lettering, bubble types and references. **Revise with AI** applies to the visible page. Back and **Resume storyboard** preserve edits. Changing the source or layout prompts before rebuilding. Drafts are temporary until appended. **Append editable page** saves native panels and a page alongside existing pages. Review saved prompts, cast notes, lettering and source IDs/hashes before sharing.
4. **Render** — After appending, render immediately or choose **Edit page**. To resume later, select a page and open **Story to page → Render**. It renders one draft at a time with the configured checkpoint, including characters. It skips shots with layers and keeps lettering editable. **Stop after this shot** pauses between shots. Run again to fill remaining blanks. For manual backgrounds, open each shot in Panel mode, select the plate and review the background prompt before rendering. Use the existing character bank and **Make Panel** for final artwork. The page displays finished panel layers. Review bubble sizes, font support and tails before printing.
5. Select a page, reopen **Story to page → Render** and choose **Print / PDF** or **Two panels per sheet**. Use the browser's Save as PDF destination. This prints the current page or crops its frames in order. Use native export first to refresh any stale B&W conversions.

### Plan the book first

**Plan** in the top bar holds the work that comes before final art. Each project has one plan. It saves as you type, has its own **Undo**, and is never changed by edits to the artwork. Restart ComfyUI once after installing this version.

1. **Story** covers the logline, premise, theme, conflict and a beat sheet. Start from a story structure or add beats one at a time, reorder them, cut without losing them and share out the page count. Mark each beat as being about the theme or about a character's arc. **Alternate theme and characters** fills in the ones you left open, in turns.
2. **Visual bible** holds characters, props and settings with the look every shot should repeat, and tests for silhouette and expressions. Link an entry to a saved asset, or upload its pictures. Collect mood pictures here and take a palette from them.
3. **Format & script** sets trim size, page count, resolution and reading direction, and how you like to script: thumbnails first, scenes and dialogue first, or panel by panel. Panel by panel offers the script as a text file for an artist.
4. **Thumbnails** lays out the whole book as facing pages. Sketch on a page with a mouse or pen, set its panels, balloons and notes, and mark page-turn reveals. **Read through** turns the pages on screen. **Print to fold and staple** makes a paper dummy: print on both sides and flip on the short edge.
5. **Review** has gates for the outline, the thumbnails and the rough art, feedback notes, and checks for pacing and missing parts. A gate shows **Changed since review** when its part changes. The checks are rules of thumb.

**Build this page** adds a planned page to the project as an editable page with its layout, lettering and cast. Nothing is drawn yet. Entries with pictures join the cast of every shot that names them. Entries without pictures add their look in words. Built pages and the plan are separate from then on.

**Bring in from Larry** reads scene titles into the beat sheet and codex entries into the visual bible, using the read-only connection. The text of a scene is fetched only when you ask for it. Nothing is written back. Larry's story plan, such as its logline and theme question, has no import button. An AI app connected to both can copy it over.

Plans are stored in `user/comic_bank/projects/plans`, mood pictures in `input/larry_plan`. Copy both when you move a project. Deleting a project moves its plan to a `_trash` folder there.

### Choose the artwork model

Open **Story to page → Cast & style → Render model**. New stories start on **FLUX.2 Klein 4B** when its files are installed, otherwise on the project default. Shots already on a page keep their saved model. The project default follows the checkpoint configured in the bank. Select a filename to pin a particular installed checkpoint to the new shots, or choose **Qwen Image Edit 2511 · blank canvas** for an experimental illustration from a white canvas. The Qwen option requires the GGUF loader, edit weights, encoder, VAE and four-step Lightning adapter. Shots with checked cast images use FLUX.2 Klein if you chose it, otherwise Qwen. Uncheck them in Storyboard to use a checkpoint for that shot.

**Style** supplies wording for the prompt. The default is Western comic. **Render model** chooses the actual artwork pipeline. Use an SDXL-compatible full checkpoint with the existing SDXL settings. The list comes from ComfyUI and includes files that may require other workflows. After installing a checkpoint in ComfyUI's models/checkpoints directory, choose **Refresh models**. No model is downloaded by the wizard.

In **Render**, leave the saved models selected or override them for the empty shots in a page or chapter run. Successful renders save the choice on the shot. The dashboard follows saved choices. Older shots without a selection use the project default. Existing layers are preserved.

After each storyboard shot renders, its balloon moves clear of the faces found and its tail points at the likely speaker. Choose the speaker of each shot in the storyboard: a ticked cast member, the person on the left or right, the largest person, or a voice from off panel. A cast name also goes into the shot's prompt, so the art places that character. For left or right, say in the shot who stands where. Check the result, because the model can still swap people. Left on **guess**, the speaker comes from the shot's wording and the size of each figure. Select a balloon and use **Aim at next person** to correct it. Balloons you have moved stay where you put them. This uses the face and person YOLO detectors.

**FLUX.2 Klein 4B** draws storyboard shots with or without cast pictures, in any art style. It has no negative prompt, so a rating can only steer it with positive words. Check the results. The menu shows it when these files are in ComfyUI's models folder:

| Folder | File | From huggingface.co |
| --- | --- | --- |
| diffusion_models | flux-2-klein-4b-fp8.safetensors | black-forest-labs/FLUX.2-klein-4b-fp8 (Apache 2.0) |
| text_encoders | qwen_3_4b_fp8_mixed.safetensors | Comfy-Org/z_image_turbo |
| vae | flux2-vae.safetensors | Comfy-Org/flux2-dev |

### Copy a prompt for another AI

In **Cast & style**, set the panel count, visual notes and audience, then choose **Copy AI prompt**. Paste it into your preferred AI, copy the numbered reply back into **Paste AI storyboard** and click **Import AI shots**. You can use this with a long scene even if local splitting is unavailable. A chapter uses the planned shot counts and a line containing only `***` between pages. In **Storyboard**, copying and importing applies to the current page only. Check the cast matches after importing.

Copying uses the clipboard or shows a manual copy field. It includes source text, notes, names and relevant draft text, without reference images or connection settings. Only paste material you want the other service to receive. No configured AI provider is needed for this workflow.

### Audience ratings

Choose **G**, **PG**, **PG-13** (default), **R** or **Unrated**. The rating guides the external prompt, built-in AI and both artwork recipes. New shots store the rating when appended. Existing art and text stay unchanged. Re-adapt a draft to revise its content after changing the rating. **Unrated** omits additional audience restrictions, while existing model, provider and checkpoint settings still apply. These are creative targets, not certified classifications or automatic output moderation. Check the results before sharing.

### Book dashboard and downloads

Open a project and choose **Book dashboard**. The whole book starts selected. Choose a chapter to select its pages, use checkboxes to refine the selection, or click a thumbnail to edit that page. The meter counts frames with artwork, including storyboard drafts. **Render empty shots** fills only selected storyboard shots that have a location and no layers. Stop after the current shot and repeat to resume.

**Export PDF** and **Export CBZ** use the selected pages in project order. They include the page margins, bleed, crops, text, borders and any enabled credit. PDF uses high-quality JPEG page images at each page’s physical size with raster lettering. CBZ contains numbered lossless PNG pages. Exports run locally in the browser. Missing artwork blocks export. Choose **Finished only** to exclude incomplete pages, or open them to fix missing files. Outdated black-and-white versions are refreshed during export. For large books, export individual chapters to reduce memory use. The CBZ writer supports classic ZIP sizes below 4 GiB.

### Adapt a chapter

1. Select a book and **Use chapter**, or paste a chapter with `***` on its own line between scenes and choose the chapter format under **Cast & style**. Select panels per page and approximate words per shot (25, 50 or 90). Check the estimate and choose **Build storyboard**.
2. The local planner groups sentences in order, starts each scene on a fresh page and extracts the first double-quoted line per shot. It preserves the prose in draft shot fields. Edit these into concise visual prompts, check lettering and confirm cast suggestions. **Revise with AI** sends the current page excerpt and draft, shared notes, direction and optional AI reference to your configured model. Review the resulting cast notes since they apply to all pages.
3. Use Previous, Next or the page list to review the draft. **Append** adds the whole group to the current project. Draft edits are temporary until appended. Each imported page retains its Larry book ID, scene ID and source hash. Editing the imported source turns it into local text and removes the Larry links when rebuilt.
4. Select any appended page in Page mode, reopen **Story to page → Render** and choose **Render chapter**. The queue follows the project's page order and skips shots with layers. Use **Stop after this shot** to pause and **Render chapter** again to resume. Rendering runs in the open browser tab. If a render fails, completed shots remain available. Print controls still operate on one page at a time.

### Reference pictures for characters and assets

Upload your own pictures of a character, creature, clothing, accessory, object or location. Use **Upload** in **Assets → Library**, **Upload pictures** on a saved asset, or **Upload pictures or a sheet** in **Story to page**. Choose PNG, JPEG or WebP files, or drop or paste them. Restart ComfyUI once after installing this version.

A character sheet with several views needs to be cut up, because a picture with many copies of a person makes the model draw many people. **Find views** boxes the full figures and the largest face. Remove any box you do not want, or drag your own around a view. The whole sheet is saved too, but never used in a shot. Objects and locations work best as one clear picture, or one box dragged around the subject.

Untick **Wear the clothes in these pictures in every shot** when the sheet shows a base outfit. Then describe the clothes in each shot, or add a clothing asset.

In **Story to page**, open **Reference pictures**, choose something saved and click **Add to story**. You can also type a name or select **Use selected codex character** first. A single picture picked there is used for this story only and is not saved in Assets.

After drafting, check the **In shot** boxes. Names in the shot suggest what to use, including unambiguous first names of people. Objects, clothing and places need their full name. Review the boxes after edits, especially when a name is only mentioned or replaced by a pronoun. A shot takes up to four references with FLUX.2 Klein or a saved workflow, and three with Qwen. Reopening the project restores the latest used reference for each name. FLUX.2 Klein and saved workflows use the references directly. With any other model, a shot with references is drawn with Qwen Image Edit 2511 and four-step Lightning. References make a shot slower, and small details can still change. The bank supplies a face or turnaround from the default variant.

On a saved asset, the **Render** buttons (full body, face close-up, turnaround and so on) can draw from the uploaded pictures too. Choose the **Style** and **Model** above the buttons. **Automatic** uses FLUX.2 Klein with the uploaded pictures when there are any, and the project's image model with the chosen tags otherwise. FLUX.2 Klein, Qwen and ComfyUI workflows with a Load Image node can see the pictures. Checkpoints such as Illustrious cannot and draw from the tags only. Renders you keep are not used as a source. Panoramas always use the tags and the project's model.

To draw a character **in a pose**, type it next to **Pose**, choose one from the **Gallery**, or do both, then press **In this pose**. With FLUX.2 Klein a gallery pose is copied: it is first redrawn as a plain mannequin, so the sample's clothes do not carry over. Qwen and saved workflows get the pose in words only. Kept posed renders are never used as the character's reference in shots.

Uploaded pictures are stored with the asset in `user/comic_bank/assets`. Single-story pictures and the copies used for drawing are in `input/larry_cast`. The project records filenames or asset IDs and optional book and entry IDs. Transfer both folders separately when moving a project. Removing a name from the roster leaves existing panels and files intact. The separate **AI reference** control sends its image to your configured writing model when you choose **Revise with AI**.

### Draw with your own ComfyUI workflows

Save a workflow in ComfyUI and it appears under **Render model** in the storyboard as **ComfyUI workflow · name**. Choose **Refresh models** if the wizard is already open. For each shot the studio fills in the prompt, the frame's shape at the workflow's own pixel count, the seed and the rating's words to avoid. The saved file never changes.

The right nodes are usually found by following the graph. If not, the wizard says why. Give the node one of these titles in ComfyUI (double-click its title), then save the workflow again:

| Node title | Use |
| --- | --- |
| Comic prompt | The text node for the shot. Write `{prompt}` inside your own text to keep words around it, such as a LoRA trigger. |
| Comic negative | The text node for things to avoid |
| Comic reference 1, Comic reference 2 | Load Image nodes that take the shot's cast pictures. Every shot then needs that many. |
| Comic output | The Save Image node to use when there are several |

Workflows that need missing nodes or model files are listed with the reason. Workflows with paid partner nodes are refused, so a page cannot spend credits. Normal saved workflows are converted with `comfy-cli`, which comes with ComfyUI Desktop. Without it, use **File → Export (API)** and save that file in `user/default/workflows`.

### Let AI apps make pages (MCP)

`larry_comic_mcp.py` is a local [MCP](https://modelcontextprotocol.io) server for AI apps that can start one, such as Claude Code, Claude Desktop and Codex. Restart ComfyUI once after installing this version.

1. Open **Connections → AI assistants (MCP)** and turn access on. It is off by default, and the choice is kept in that browser.
2. Open **Connect an AI app**, copy the settings into the app's MCP configuration and restart the app. The settings include ComfyUI's own MCP server when it is installed, so the same assistant can build a workflow and then use it for comic pages.
3. Keep Comic Studio open. The assistant works in that tab, and you see each change.

An assistant can open and create projects, add pages, change storyboard shots and lettering, draw and redraw shots, look at pages, read and fill in the plan and build planned pages, add and check reference pictures, and save new workflows. Give it the full path of a PNG, JPEG or WebP file on this computer, for example "add C:\\Art\\mara.png as the character Mara, it is a character sheet". It has no tool to delete pages or artwork, or to replace a saved workflow. A redrawn shot keeps its earlier picture as a hidden layer. It cannot change anything while you have a window such as the storyboard open. What the assistant reads goes to its AI provider. The link only accepts requests from this computer. Any program on this computer can use it while access is on.

If ComfyUI uses another port, set `LARRY_COMIC_URL` in the app's MCP settings, for example `http://127.0.0.1:8000`.

### Optional configuration

Open **Connections** in the top bar at http://127.0.0.1:8188/comic. You can configure either service independently. Both are optional.

1. For Larry, enter the base URL or the address ending in `/mcp` and a read-only plugin token scoped to the desired books. Test checks the number of accessible books.
2. For the AI writing model, enter the full chat completions URL, model name and optional bearer key. Test sends a short text prompt that may incur a charge. Use a vision model for optional image input.
3. Select **Save** on each configured service. Test alone does not save changes. A blank credential keeps the existing value at the same address. To use a different address, re-enter the credential or select the keyless option for AI.
4. **Reset** clears the selected local override and returns to environment defaults. It does not revoke tokens at the provider.

On Windows the adapter stores separate current-user DPAPI-protected files in `%LOCALAPPDATA%\\LarryComicStudio` outside the comic project. Other platforms keep overrides for the current process only. Saved settings take effect immediately. Environment variables still work as optional defaults and require restarting ComfyUI after changes. Use a trusted local installation. The adapter only accepts same-origin loopback requests. Do not expose it via a reverse proxy. Anyone with access to the local editor can use the configured credentials.

| Variable | Value |
| --- | --- |
| LARRY_URL | StoryForge base address, HTTPS or loopback HTTP |
| LARRY_TOKEN | Read-only plugin token scoped to selected books (Settings → Plugins) |
| LARRY_CHAT_URL | Full OpenAI-compatible chat completions endpoint, HTTPS or loopback HTTP |
| LARRY_CHAT_MODEL | Model identifier. Choose a vision model for image references |
| LARRY_CHAT_KEY | Optional bearer token for the chat endpoint |

The Larry adapter only issues GET requests. The AI button sends scene text, notes, draft, instructions and optional resized reference to the configured model, which may charge for use. Dictation depends on browser support and may use an online service. Manual layout needs neither integration. No automatic character training or image identity guarantee. If panel preparation fails, unused blank locations may remain in the bank.

Run `node --test tests/storyboard.test.cjs tests/render-story.test.cjs tests/chapter.test.cjs tests/book.test.cjs` and `python tests/test_larry.py` for layout and mocked adapter checks. Run `python tests/test_connections.py` with ComfyUI’s Python to exercise temporary storage and local HTTP test services.

---

# Comic Studio for ComfyUI

**A comic and manga panel app that runs inside ComfyUI.** Place your characters on a location, pick poses, render,
compose the panel and lay it out on a page, with consistent characters, outfits and places from panel to panel.
ComfyUI renders everything in the background, so you never touch a node graph.

![Page mode: a five-panel manga page](docs/images/page_mode.jpg)

**Open it:** start ComfyUI and go to `http://127.0.0.1:8188/comic`, or use **Comic Studio → Open Comic Studio** in
ComfyUI's menu. &nbsp;·&nbsp; [User manual](docs/USER_MANUAL.md) &nbsp;·&nbsp; [Report a bug](https://github.com/Starkpt/comfyui-comic-studio/issues)

Free and open source (GPL-3.0). Early release.

### What's new in 0.1.4
- **Prompt areas:** draw an area on the location (brush, rectangle or a shape with movable points) and say what goes
  there ("a potted plant", "a framed poster"). It's painted into the panel's own copy of the location, and what you
  add hides characters standing behind it like real furniture. Optional LoRA per area. New **Area** tool (A).
- **Empty panels:** a panel without a location, at any size (presets from square to wide strips), plain or with a
  background rendered from a prompt; floor, depth, walls and objects are then found like on any location.
- **Fix an area** on a finished panel: rectangle and shape tools besides the brush, and an optional LoRA.

Earlier (0.1.3): camera gizmo and Turn, 360° panorama locations, layer multi-select and Duplicate, outfits piece by
piece, sit spots, render queue.

---

## Panel mode

![Panel mode](docs/images/panel_mode.jpg)

- **Layers** for characters, pairs (two people interacting), crowds, creatures and the location plate. Move, flip,
  hide, lock, group and duplicate them; select several with Ctrl / Shift+click and move them together. Crowds can be
  split into individual people.
- **Real scale and depth.** Each location has a detected floor and horizon. Drag a character along the floor and it
  resizes with distance, and nearer characters are drawn in front automatically.
- **Camera gizmo** on every character: drag around a small figure to pick the direction (front, three-quarter,
  profile, back three-quarter, back) and the camera height. **Turn this render** keeps the exact render and moves the
  camera around it (Qwen + Multiple Angles LoRA, optional).
- **Walls and objects.** Walls are found in the depth map, so characters snap to stand against them. Furniture, doors
  and other objects are recognised and placed in depth, so a character behind a desk is hidden by it, while you drag and
  in the finished panel. **Sit spots** seat a character on a recognised chair or sofa.
- **Make Panel** composes everything, blends the edges, adds contact shadows, upscales 2× and re-details faces and
  hands with each character's own LoRA, so background characters get the same detail as the foreground.
- **Prompt areas:** draw areas on the location (brush, rectangle or shape) with their own prompt and optional LoRA;
  they're painted into this panel's copy only, and added things hide characters behind them.
- **Empty panels** at any size, plain or with a background rendered from a prompt.
- **Compose with Qwen** (optional) makes people interact naturally, e.g. "they face each other and shake hands".
- **Edit by instruction** (Qwen-Image-Edit 2511) changes an outfit, expression, item or pose while keeping identity.
- **Outfits** from the character's own outfits, or composed piece by piece with a color per piece.
- **Version history** for each character layer: pin, delete, and clean up renders no project uses.
- **Render queue** with progress and time estimates; jobs run one at a time and can be cancelled or retried.

## Characters and assets

![Character creator](docs/images/create_character.jpg)

- **Step-by-step creators** for characters (humans plus 25+ fantasy races), creatures, clothing, accessories, objects
  and locations, with drawn option tiles and the exact prompt shown as you go.
- **Library** with reference renders, turnaround sheets and face close-ups for every asset.
- **LoRA training inside the app:** build a captioned dataset from a character, train its LoRA (about 40 min on an
  8 GB card) and use it in panels automatically.

## Poses

![Pose gallery](docs/images/pose_gallery.jpg)

- **Pose gallery** with sample pictures, groups, favourites and search.
- **Pose from picture:** every person in any photo or manga page becomes a reusable pose (DWPose).
- **Create → Pose:** describe a pose in words, adjust one by instruction ("raise the left arm"), or drag the joints of
  a skeleton and preview the figure.

![Skeleton editor](docs/images/pose_editor.jpg)

## Locations, finishing and pages

- **Location bank** for recurring places, each with several views and lightings (day, evening, night...).
- **360° panorama locations:** render the whole place once (Qwen-Image 2512 + a 360 LoRA, optional), look around it
  in the browser and make views; each view is repainted in the app's style and keeps an exact horizon and camera.
- **New camera angle** of the same room: depth re-projection plus Qwen fills in the newly visible areas.
- **Fix an area** (inpaint, by brush, rectangle or shape), **black & white manga** (screentone, flat tones, ink lines), **focus and speed lines**.
- **Page mode:** page size presets, ready-made layouts, gutters and bleed, reading direction, speech, thought and
  shout bubbles, a black & white page switch, a small switchable credit mark, and PNG export at print DPI.

## Requirements

- **ComfyUI 0.46 or newer** (Desktop or portable). Built and tested on Windows with an **NVIDIA RTX 3070 (8 GB VRAM)**
  and 16 GB RAM. 32 GB RAM is recommended for the Qwen steps.
- **Node packs:** [Impact Pack](https://github.com/ltdrdata/ComfyUI-Impact-Pack),
  [Impact Subpack](https://github.com/ltdrdata/ComfyUI-Impact-Subpack),
  [ControlNet Aux](https://github.com/Fannovel16/comfyui_controlnet_aux) and
  [ComfyUI-GGUF](https://github.com/city96/ComfyUI-GGUF).
- **Models,** about 35 GB plus 7 GB for LoRA training: an Illustrious/NoobAI checkpoint, NoobAI OpenPose and lineart
  ControlNets, Qwen-Image-Edit 2511 (GGUF Q4) with its text encoder, VAE and Lightning LoRAs, 4x-AnimeSharp, BiRefNet
  and the adetailer YOLO detectors. Optional: the Multiple Angles LoRA (0.3 GB, Turn) and Qwen-Image 2512 GGUF plus
  the Qwen 360 Diffusion LoRA (13 GB, panorama locations).

You don't need to collect these by hand. On first start, **Documentation → Setup check** lists what's missing and
downloads the models into the right folders. The checkpoint comes from Civitai, so it opens in your browser instead.

| Typical times on an RTX 3070 | |
|---|---|
| Character render | ~1 min |
| Make Panel | 1–2 min (+2.5 min with Compose) |
| Prompt area / empty-panel background | ~15 s each / ~20 s |
| Edit by instruction (Qwen) | ~1.5 min |
| New camera angle | ~2 min |
| Turn this render (Qwen) | ~1.5 min |
| 360° panorama (once per place) / a view from it | ~5 min / ~30 s |
| Black & white, effect lines | seconds |
| LoRA training (1000 steps) | ~40 min |

## Install

1. **ComfyUI Manager:** search for **Comic Studio** and install. Or clone this repository into `ComfyUI/custom_nodes/`
   and run `pip install -r requirements.txt` with ComfyUI's Python.
2. Install the four node packs above. Manager's "Install Missing Custom Nodes" doesn't list them, because the app
   builds its graphs itself; the Setup check does.
3. Restart ComfyUI, open `/comic` and run the Setup check.

Your data (characters, locations, poses, projects) lives in `ComfyUI/user/comic_bank/` and starts with starter
content: the pose library, option lists, an office location (walls and objects already found), two original characters
(Iris and Dorian) and a ready **Starter: Office** project with both rendered, so you can try Panel mode and Make Panel
right away. They come without their LoRAs, so new renders of them vary more in the face than a trained character. Renders go to `ComfyUI/output/comic_studio/`.

## Limitations

- **Hardware:** tuned for 8 GB VRAM; the Qwen steps lean on system RAM. One job runs at a time, and renders wait
  while a LoRA trains. Only tested on Windows with NVIDIA.
- **Identity:** without a trained LoRA, faces and small details vary between renders. More than about three LoRAs at
  once fight each other.
- **Back views:** the standing poses turn reliably (the back three-quarter shows the head over the shoulder); other
  poses are steered by tags and can come out less turned.
- **Qwen edits** keep identity well but not perfectly; very different outfits or poses can change small details.
- **Camera:** new angles work for moderate moves only (no reverse shots), and everything outside the original picture
  is invented. High and low cameras are approximations. Panorama views can look anywhere but the camera stays at the
  centre of the place, and the repaint can change small or cut-off objects.
- **Scene model:** one flat floor. No stairs, slopes or multiple levels.
- **Prompt areas:** what you add fills the area you draw (its size and shape steer the result), and it hides
  characters as one flat piece at its base distance.
- **Objects** are recognised from shape and colour (150 everyday kinds); drawn styles can confuse it, and thin parts
  (chair legs, leaves) can hide a little too much or too little. Object recognition is optional (0.9 GB model).
- **Crowds** use generic looks (no LoRAs) and a light face pass. Creatures get no face pass.
- **Pair poses** are a fixed list; other contact between characters needs Compose.
- **Poses:** people only (no animal poses). The skeleton editor is 2D and body-only (no fingers).
- **Lettering:** simple bubbles with system fonts. No automatic text fitting, and no comic fonts are included.
- **Style:** anime/manga models out of the box. Another checkpoint can be set in `project.yaml`, but only the default
  is tested.

The [user manual](docs/USER_MANUAL.md) lists the limits of every feature.

## Roadmap

- **Keyframes / motion comics:** a timeline with keyframes on layer position, scale and rotation, camera pan and zoom,
  depth parallax and MP4 export. Later, AI in-betweens between two panels and pose-driven character animation.
- **Light sources:** place a lamp, window, sun, candle or neon light by point and direction, and get matching light
  and shadows.
- **Group and scene camera:** turn the camera around a group or the whole scene, the panorama background included.
- **Model presets:** tested profiles for other checkpoints, LoRAs and ControlNets.
- **Rendered option tiles** in the character creator, replacing the drawn icons.

## License

[GPL-3.0](LICENSE), like ComfyUI. The models are not part of this repository and keep their own licenses.

Third-party artwork (icons) keeps its own license: see [CREDITS.md](CREDITS.md).

Render by Fahad Hashmi from <a href="https://thenounproject.com/browse/icons/term/render/" target="_blank" title="Render Icons">Noun Project</a> (CC BY 3.0), adapted (cube and arrow redrawn)
