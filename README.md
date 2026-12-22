# Our Memory Museum

A first-person birthday gallery built with React, Vite, React Three Fiber, Three.js, Drei, Rapier and GSAP. All architecture is generated in code.

## Run

```sh
npm install
npm run dev
```

Open the local address printed by Vite. Use a desktop browser with WebGL. Click **Enter the museum**, then use **WASD** and the mouse. **Esc** pauses. Where pointer lock is unavailable (including some embedded browsers), hold the mouse button and drag to look. WASD still moves. Mouse-look and drag-to-look both use 70% of the original sensitivity.

```sh
npm run build
npm run preview
```

## Personalize

Edit `src/data/memories.js`. Replace `public/memories/photos/1.jpeg` through `14.jpeg`, or change the image paths. Configure titles, descriptions, positions, rotations and activation distances in the same file. Each frame follows its photo's original aspect ratio without cropping or stretching. Wall photos fit within 2.25 metres wide and 2.65 metres tall; centerpieces can be up to 2.5 metres wide. A thin matte-black inner border separates each photograph from the gold frame. Captions and picture lights follow the frame dimensions.

Approach the final screen and press **Space**. The camera settles onto the red velvet bench, then the curtain pauses briefly before opening. The slideshow starts after the curtain clears the screen. Press a movement key to stand and walk. Walking out of range resets the silent slideshow for the next viewing. The curtain stays open until you reload the page.

## Layout and interactions

The entrance plays `public/memories/audio/happy-birthday-intro.mp3` once. If autoplay is blocked, select **Play birthday music** or click an open part of the entrance scene. The ribbon cut stops the birthday song and starts `public/memories/audio/final.mp3`, which loops at 35% volume through the film. Both tracks follow the entrance sound control.

The entrance is at Z=0. Eight memories line the first corridor, alternating walls at an even 4.5m interval along the walkway. A freestanding wall at Z=-44.5 holds a separate gold-framed centerpiece on each face and leaves walkable passages on both sides. The second doors are at Z=-48.5, four more memories follow at the same 4.5m interval, and the film is at Z=-75.25. The architectural shell is 8m wide, 5m high and 84.5m long, including the entrance and rear allowance. `galleryLayout` in the media data file drives the walls, floor, trim, ceiling fixtures, colliders, doors and navigation boundaries. Player eye height is 1.65m.

`src/proximity.js` implements a shared distance registry with hysteresis. Doors use GSAP; light intensities damp smoothly each frame. Rapier supplies fixed architectural colliders and a kinematic player; a swept axis check keeps the camera outside the central wall and closed doors. The corridor bounds prevent leaving the floor. Materials, a procedural marble map, a generated reflection environment, capped DPR and a single shadow-casting spotlight keep rendering bounded.

## Sample assets

The gallery ships with fourteen starter photographs from [Unsplash](https://unsplash.com/license) in `public/memories/photos/`. The rear screen uses the short flower clip from [MDN's CC0 video samples](https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4), with a matching Unsplash poster. Replace these local files with personal photos and a video to personalize the gallery.

Fonts: Cormorant Garamond and Manrope from Google Fonts (SIL Open Font License). All runtime assets are served locally; the experience does not require external 3D models or a third-party asset server.

## Verification

Production compilation and browser rendering were checked. The embedded preview rejected native pointer lock; the drag-to-look fallback was verified visually. Full walkthrough, native pointer lock, audio with a personal film, and RTX 3050 frame rate still need a manual check in a desktop browser.

The rear centerpiece uses `14.jpeg`. Its position and 180-degree rotation are configured as `centerpiece-back` in the media data file.
