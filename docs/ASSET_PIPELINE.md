# Asset pipeline

The opening scene currently uses shared procedural geometry and local materials, with no downloaded model dependency. This keeps the prototype usable offline and avoids unverified licenses. The scene components are grouped so suitable GLB files can replace their procedural equivalents later.

## Import checklist

1. Inspect the model preview and intended scale before downloading.
2. Confirm the exact file's license in its source repository.
3. Prefer a textured GLB with embedded resources.
4. Save only selected assets under `public/assets/`.
5. Record author, repository, source URL, license, and modifications in `ASSET_SOURCES.md`.
6. Load through `GLTFLoader`; provide a procedural fallback if the file is missing.
7. Reuse geometry and materials for repeated participants and props.

The Khronos glTF Sample Assets repository identifies Water Bottle as a CC0 model by Microsoft. It remains a possible replacement for the temporary bottle mesh after its preview is reviewed and its placement is tested in this scene.
