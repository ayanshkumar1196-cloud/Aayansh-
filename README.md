# Ayansh Kumar — 3D Animated Portfolio Website

Personal 3D animated portfolio website for **Ayansh Kumar** (Class 5A, DAV Public School, Saharsa, Bihar).

## Files in This Repository

- `index.html` — Page structure and content
- `styles.css` — Responsive design, dark studio theme, lighting presets, and 3D holographic portrait card styling
- `app.js` — Real-time WebGL 3D engine (with Canvas 2D fallback), procedural 3D scenes, modal inspector, voice intro visualizer, and contact form handler
- `assets/ayansh.jpg` — Profile photo
- `README.md` — Setup and GitHub Pages guide

## Features

- Real-time interactive **WebGL 3D hero scene** (drag to orbit, switch between 3 sculptures: Nexus Knot, Orbital Core, Prism Array)
- **Global 3D controls**: Pause/Resume motion, Speed slider, Solid/Wireframe toggle, and 3 lighting presets (`Warm Gold`, `Arctic Cyan`, `Studio Noir`)
- **4 live 3D showcase scenes** with filter tabs and an interactive **3D Inspector Modal**
- **3D tilting holographic portrait card** featuring Ayansh's photo
- **Interactive Voice Intro** powered by the browser's Web Speech API with an animated audio-reactive ring visualizer (ready to upgrade to a recorded `.mp3` and rigged `.glb` avatar later)
- Direct email contact (`ayanshkumar.1196@gmail.com`), one-click Copy Email button, and a pre-filled `mailto:` message builder
- Zero external CDN dependencies — works directly on GitHub Pages and offline

## Upload to GitHub & Publish on GitHub Pages

1. Create a new public repository on GitHub (for example, `ayansh-kumar-portfolio`).
2. Upload these individual files while keeping the folder structure:
   - `index.html`
   - `styles.css`
   - `app.js`
   - `README.md`
   - `.gitignore`
   - `assets/ayansh.jpg` (inside an `assets` folder)
3. Open **Settings → Pages** in your GitHub repository.
4. Under **Build and deployment**, select **Deploy from a branch**, pick `main` and `/ (root)`, then click **Save**.
5. After a minute or two, your live site will be available at:
   `https://<your-github-username>.github.io/<your-repo-name>/`

## Upgrading to a Full Talking 3D Avatar Later

1. Generate or sculpt a rigged `.glb` 3D avatar with facial blendshapes (for example, using Ready Player Me or Blender).
2. Load it in `app.js` using Three.js `GLTFLoader`.
3. Connect a recorded audio file via the Web Audio API (`AnalyserNode`) to animate mouth/head morph targets in sync with speech.

## Contact

- **Email:** [ayanshkumar.1196@gmail.com](mailto:ayanshkumar.1196@gmail.com)
- **School:** DAV Public School, Saharsa, Bihar (Class 5A)
