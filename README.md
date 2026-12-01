# Sestid Canvas

**Connect ideas, references, scripts and storyboards on one creative canvas.**

[简体中文](README_CN.md) · [Usage guide](USER_GUIDE.md) · [Online demo](https://sestid.github.io/Sestid-Canvas/)

Sestid Canvas is a visual creative workspace. Capture ideas, organize references, write scripts and plan shots on an infinite canvas. Connect nodes to build your workflow and turn scattered inspiration into a clear creative direction.

![Sestid Canvas creative workspace](docs/images/canvas-workspace.png)

## Features

- **Infinite canvas:** pan and zoom freely, navigate with a minimap, search assets and focus on individual nodes.
- **14 node types:** text, image, video, audio, script, scene, character, prop, storyboard, video sequence, spatial preview, toolbox, asset group and general group.
- **Flexible workflows:** connect references, select multiple nodes, group, align, distribute, arrange automatically, snap to a grid and add color labels.
- **Fluid editing:** copy, cut, paste, undo, redo, lock nodes, open context menus and find actions through command search.
- **Creative templates:** start with storyboarding, product visuals, short films or character development, and build your own workflows with tool presets.
- **Reusable materials:** drop or paste images, import video, audio and text files, reuse library assets and switch between material versions.
- **Local projects:** autosave, project switching, snapshots, a recycle bin and JSON import/export keep your work organized and easy to back up.

## Image editing

Crop, rotate and flip images directly from the canvas. Adjust brightness, contrast and saturation, draw annotations, or split an image into a 2×2 or 3×3 grid. Save results as new connected nodes while preserving the original.

![Image editor](docs/images/image-editor.png)

## Scripts and storyboards

Write inside a node or open a fullscreen editor. Split writing into paragraphs and create editable storyboard rows. Record each shot's description, dialogue, framing and duration, reorder shots, track total duration, export CSV and create image or video nodes for individual shots.

![Fullscreen storyboard editor](docs/images/storyboard-editor.png)

## Video, audio and spatial previews

- **Video:** play local media, preview a selected range and capture the current frame into an image node.
- **Audio:** edit dialogue and voice notes, adjust playback speed and volume, and trim selected audio into a WAV file.
- **Video sequence:** connect clips, reorder shots, preview them consecutively and export an edit list.
- **Spatial preview:** explore composition with horizontal and vertical angles and focal-length controls.

## Quick start

Node.js 18+ and npm are required.

```bash
git clone https://github.com/Sestid/Sestid-Canvas.git
cd Sestid-Canvas
npm ci
npm run dev
```

Open the URL printed in the terminal, normally `http://localhost:3000/Sestid-Canvas/`.

Build and preview:

```bash
npm run build
npm run preview
```

## Start creating

1. Choose **Add node** in the bottom toolbox, double-click blank space for a text node, or start from **Templates**.
2. Drop files onto the canvas or choose **Upload** to import images, video, audio, TXT and Markdown.
3. Drag between node handles to connect references. Select a node to edit its content, or select several to group and align them.
4. Find content in the asset drawer, or press **Cmd/Ctrl + K** to search commands and nodes.
5. Create snapshots to save creative milestones, and use **Import / Export** to back up your canvas.

Import [the sample canvas shown above](docs/examples/story-workspace.json) to explore a project with ideas, reference images, a script and a storyboard. See the [usage guide](USER_GUIDE.md) for more details.

## Saving your work

Projects and materials are stored in the current browser with automatic saving and manual backups. Export your canvas as JSON before switching browsers or clearing browser data, then import the file to restore your work.

## Built with

React 18 · TypeScript · Vite · React Flow · MobX · Ant Design · Lucide

## License

Licensed under [MIT](LICENSE).
