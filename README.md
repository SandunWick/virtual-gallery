# 🎂 Our Memory Museum – Personalized 3D Birthday Experience

A personalized, interactive 3D birthday surprise gallery where memories come to life.

**Our Memory Museum** is a first-person 3D birthday experience designed to create a unique and memorable surprise for someone special. Instead of presenting birthday photographs in a traditional gallery, the project transforms personal memories into an immersive virtual museum that visitors can explore.

Visitors can walk through a beautifully designed 3D environment, discover framed photographs, experience birthday music, and enjoy a personalized cinematic presentation at the end of the journey.

The entire environment, including its architecture, gallery layout, lighting, decorations, and interactions, is generated programmatically using Three.js and React Three Fiber.

---

## ✨ Features

### 🏛️ Immersive 3D Museum
- Fully interactive first-person 3D environment.
- Custom-designed museum architecture generated through code.
- Elegant interior featuring marble-inspired materials, gold frames, and decorative lighting.
- Multiple gallery sections connected through corridors.
- Realistic movement and collision detection.

### 📸 Personalized Memory Gallery
- Display personal photographs inside elegant gold-framed picture frames.
- Support for fourteen individual memory photographs.
- Automatically preserve each photograph's original aspect ratio.
- Customizable photograph positions, rotations, captions, and activation distances.
- Separate centerpiece photographs displayed on both sides of a freestanding wall.

### 🎮 First-Person Navigation
- Explore the museum using WASD keyboard controls.
- Mouse-based camera movement.
- Alternative drag-to-look controls for browsers where pointer lock is unavailable.
- Escape key to pause the experience.
- Collision detection to prevent walking through walls and closed doors.

### 🎵 Birthday Music & Audio Experience
- Personalized birthday introduction music.
- Background music during the cinematic presentation.
- Automatic music transitions during the experience.
- Looping background soundtrack.
- Audio controls for managing the music experience.

### 🎬 Cinematic Birthday Finale
- Interactive final viewing area featuring a red velvet bench.
- Press Space to activate the cinematic experience.
- Camera smoothly settles onto the bench.
- Animated curtain-opening sequence.
- Personalized slideshow presentation begins after the curtain opens.
- Movement controls allow visitors to leave and reset the slideshow.

### 💡 Interactive Environment
- Proximity-based interactions.
- Animated doors powered by GSAP.
- Smooth lighting transitions.
- Dynamic picture lighting.
- Procedural marble textures and generated reflection environment.

---

## 🛠️ Technology Stack

| Technology | Purpose |
|---|---|
| React | Application structure and UI |
| Vite | Development environment and build tool |
| Three.js | 3D rendering |
| React Three Fiber | React-based 3D scene development |
| Drei | 3D helpers and utilities |
| Rapier | Physics and collision detection |
| GSAP | Animations and transitions |
| JavaScript | Application logic |
| HTML5 / CSS3 | Styling and interface |

---

## 🏗️ Project Architecture

```text
Our-Memory-Museum/
│
├── public/
│   └── memories/
│       ├── photos/
│       │   ├── 1.jpeg
│       │   ├── 2.jpeg
│       │   ├── ...
│       │   └── 14.jpeg
│       │
│       └── audio/
│           ├── happy-birthday-intro.mp3
│           └── final.mp3
│
├── src/
│   ├── data/
│   │   └── memories.js
│   │
│   ├── proximity.js
│   └── ...
│
├── package.json
└── README.md
```

*Note: The structure above highlights the main project files and assets. Other source files and components are omitted for readability.*

---

## 🚀 Getting Started

### Prerequisites

Make sure you have installed:

- Node.js
- npm
- Git
- A modern desktop browser with WebGL support

### 1. Clone the Repository

```bash
git clone https://github.com/SandunWick/virtual-gallery.git
```

### 2. Navigate to the Project Directory

```bash
cd virtual-gallery
```

### 3. Install Dependencies

```bash
npm install
```

### 4. Start the Development Server

```bash
npm run dev
```

Open the local URL displayed in your terminal by Vite.

### 5. Build for Production

```bash
npm run build
```

### 6. Preview the Production Build

```bash
npm run preview
```

---

## 🎨 Personalization Guide

One of the main purposes of this project is to make the experience customizable for different birthday celebrations.

### 1. Customize Memories

Edit:

```text
src/data/memories.js
```

You can configure:

- Photograph paths.
- Memory titles.
- Descriptions and captions.
- Photograph positions.
- Frame rotations.
- Activation distances.

### 2. Replace Photographs

Replace the starter photographs inside:

```text
public/memories/photos/
```

The project supports fourteen memory photographs by default.

You can also update the image paths in the memory configuration.

Photographs automatically maintain their original aspect ratios without cropping or stretching.

### 3. Customize Birthday Music

Replace the audio files inside:

```text
public/memories/audio/
```

| File | Purpose |
|---|---|
| `happy-birthday-intro.mp3` | Entrance birthday music |
| `final.mp3` | Background music during the cinematic finale |

### 4. Customize the Gallery

The gallery layout is controlled through the `galleryLayout` configuration in the media data file.

You can customize the arrangement and positioning of the gallery architecture, including walls, floors, ceiling fixtures, decorative elements, doors, and navigation boundaries.

---

## 🎮 Controls & Navigation

| Control | Action |
|---|---|
| W | Move forward |
| A | Move left |
| S | Move backward |
| D | Move right |
| Mouse | Look around |
| Mouse Click + Drag | Alternative camera movement |
| ESC | Pause the experience |
| SPACE | Activate the final cinematic presentation |

**Important:** This experience is designed primarily for desktop browsers. Mobile devices are not currently supported.

---

## 🎞️ Experience Flow

1. **Birthday Entrance** – Enter the museum with a personalized birthday introduction.
2. **Memory Exploration** – Walk through the gallery and explore the framed photographs.
3. **Gallery Discovery** – Discover additional memories and centerpiece photographs.
4. **Final Viewing Area** – Approach the red velvet bench and activate the cinematic finale.
5. **Birthday Slideshow** – Watch the personalized slideshow after the curtains open.

---

## 🖼️ Assets & Credits

### Photography
The project includes fourteen starter photographs sourced from [Unsplash](https://unsplash.com/license).

These can be replaced with personal photographs to create a customized birthday experience.

### Video
The rear-screen video uses the flower video sample from MDN's CC0 video collection:

[MDN CC0 Video Samples](https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4)

### Fonts
- Cormorant Garamond
- Manrope

Both fonts are distributed under the SIL Open Font License.

### 3D Environment
The museum architecture and environment are generated programmatically. No external 3D models or third-party 3D asset servers are required.

---

## 🔍 Technical Implementation

Some of the important technical implementations include:

- **Procedural Architecture:** Generates the museum environment using code instead of pre-built 3D models.
- **Physics and Collision Detection:** Uses Rapier with fixed architectural colliders and a kinematic player controller.
- **Proximity System:** Implements a shared distance registry with hysteresis to manage interactive elements.
- **Animation System:** Uses GSAP for door animations and smooth transitions.
- **Rendering Optimization:** Uses capped device pixel ratio, controlled shadow rendering, and optimized lighting.
- **Responsive Image Frames:** Calculates frame dimensions based on the original aspect ratios of photographs.

---

## 🧪 Testing & Verification

- Production build compilation verified.
- Browser rendering checked.
- Drag-to-look fallback visually verified in an embedded browser environment.
- Native pointer lock, complete desktop walkthrough, personalized audio playback, and hardware-specific performance require additional manual verification.

---

## 👨‍💻 Developer

**Sandun Wickramanayake**

Information Technology Undergraduate  
General Sir John Kotelawala Defence University (KDU)

- GitHub: [@SandunWick](https://github.com/SandunWick)
- Portfolio: Add your portfolio URL here
- LinkedIn: Add your LinkedIn URL here

---

## 📄 License

This project is available for personal and educational purposes. Please contact the repository owner before redistributing or using the project commercially.

---

**Made with ❤️ to turn special memories into an unforgettable birthday experience.**
