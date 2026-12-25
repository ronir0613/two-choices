# Renderpeople integration report

Source archives: `C:\Users\rapak\Downloads\renderpeople_free_rigged_people_FBX\rp_{claudia,carla,eric}_rigged_*.zip` (archives retained in Downloads; working extracts are in `.renderpeople-source/`, outside `public`). Extracted contents include six FBX variants per person (`yup_a`, `yup_t`, `zup_a`, `zup_t`, `u3d`, `ue4`), a preview JPG, and diffuse, gloss, mask01, mask02, and normal JPGs. No separate material, skeleton, or documentation files were present; rigs are embedded in FBX.

| Character | Imported FBX | Meshes | Polygons | Armature | Bones | Browser asset |
|---|---|---:|---:|---|---:|---|
| Claudia | `rp_claudia_rigged_002_yup_a.fbx` | 1 | 11,012 | `rp_claudia_rigged_002` | 88 | `public/assets/characters/renderpeople/claudia.glb` |
| Carla | `rp_carla_rigged_001_yup_a.fbx` | 1 | see Blender log | see Blender log | see Blender log | `public/assets/characters/renderpeople/carla.glb` |
| Eric | `rp_eric_rigged_001_yup_a.fbx` | 1 | 10,558 | `rp_eric_rigged_001` | 88 | `public/assets/characters/renderpeople/eric.glb` |

Conversion script: `scripts/blender/convert_renderpeople.py` (Blender 5.3). GLB exports completed. Diffuse and normal maps are packed; source high-resolution textures remain intact in the extracted source folders. Blender warned that FBX vertices with more than four joint influences are reduced to the four highest weights for glTF compatibility.

Runtime integration uses GLTFLoader and SkeletonUtils.clone for the five NPC instances (Claudia, Eric, Carla, Claudia, Eric). It keeps textures and applies a grayscale shader while preserving texture detail. NPCs are loaded asynchronously and load failures are logged to the browser console.

## Verification status

- Exported GLBs: yes.
- Room loader / five NPC assignment: implemented.
- Seated armature pose: **not verified or authored**. Exported models use the imported bind pose; armature posing is a required follow-up before claiming seated characters.
- Browser appearance, close-up texture quality, fit against chairs/table, and default camera visibility: **not visually verified**.
- Dedicated side-by-side preview route and five requested screenshots: **not created**.
- `npm run build`: passed.

Original Renderpeople product links: https://renderpeople.com/free-3d-people/ (source package listings; individual product URLs were not included in the downloaded archives).

## Claudia single-character diagnostic (2026-12-19)

- Verified source FBX: .renderpeople-source/rp_claudia_rigged_002_FBX/rp_claudia_rigged_002_yup_a.fbx (21,619,040 bytes). Source diffuse and normal JPEGs are in the sibling 	ex directory (20,650,323 and 50,222,196 bytes); gloss, mask01, mask02 are also present. No external MTL file; FBX contains the material.
- Blender import: succeeded. 1 mesh, 11,012 polygons, material p_claudia_rigged_002_mat, armature p_claudia_rigged_002 with 88 bones, mesh bound to armature. Imported bounds are 1.229 × 0.337 × 1.840 Blender units (Z is the long axis in the imported FBX). Source maps were 8192×8192 (diffuse/normal; inferred from exact downsizing in the script) and were copied/downscaled to 2048×2048 for this test.
- Blender file saved at public/assets/characters/test/claudia-test.blend.
- GLB export completed to public/assets/characters/test/claudia-test.glb; output size: 22441100 bytes. 2K texture copies: diffuse 779660 bytes, normal 1001016 bytes. Export warning: vertices with >4 bone influences are reduced to top four by glTF export.
- Separate page: /claudia-preview.html, uses GLTFLoader, OrbitControls, gray ground/background, ambient + two directional lights, bounds helper, wireframe toggle, progress and explicit errors. It logs mesh/material/texture/bone/bounds counts after load.
- Browser verification: blocked. The attached browser timed out at http://localhost:4173/claudia-preview.html; opening the same host/port at 127.0.0.1 showed an unrelated ToolCosa page, indicating the port is routed to a different service. A second attempt at port 5178 also timed out. Thus browser loading, visual visibility, and texture display remain **unverified**; no 404/WebGL/GLTF error can be asserted because the page never reached this Vite server. The export alone does not prove browser success.
- 
pm run build: passed. Vite production config currently builds only index.html, so the diagnostic HTML is available from the dev server but is not emitted into dist.

### Likely root cause to investigate in the original game

The three earlier GLBs were 71.7 MB (Claudia), 73.3 MB (Carla), and 19.1 MB (Eric), due to unoptimized packed 8K source maps. The original scene also normalizes a GLB by its largest dimension and assigns it a 1.66-unit height, but no browser render evidence was collected then. This diagnostic now isolates those variables; actual page reachability is the immediate blocker to identifying whether the original game fails at network load, WebGL memory, orientation, or placement.

### Browser verification update

Opened the existing game Vite server directly at `http://localhost:5173/claudia-preview.html` (the working project server; no ToolCosa process was involved). Browser page reports: **Loaded Claudia · 1 mesh · 1 skinned · 88 bones · 1.23 × 1.84 × 0.34 m**. Visual screenshot confirms full standing model is visible with clothing and face textures. The initial preview alignment put the floor through the centered model; corrected placement to set model feet at y=0. No visible load error. Browser DevTools Network/console log export was unavailable in the attached browser, so this confirms successful GLTFLoader completion, not an exhaustive console audit.

Removed the temporary Vite servers started for this diagnostic on ports 4173 and 5178. Port 5173 remains the user's existing game server and was not stopped. The earlier ToolCosa page was caused by testing through the wrong host/port route; it was not a local process to terminate.
