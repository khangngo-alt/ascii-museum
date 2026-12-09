# The ASCII Museum

A virtual museum of iconic paintings redrawn in animated ASCII. Scroll along the gallery wall and tap a painting to step inside it.

**Now showing:** *The Kiss*, Gustav Klimt (1907–1908)

## Run it locally

No build step and no dependencies. It's plain HTML, CSS and JavaScript.

```bash
cd ascii-museum
python3 -m http.server 8000
```

Then open http://localhost:8000. (Opening `index.html` by double-clicking mostly works too, but a local server is closer to how GitHub Pages behaves.)

## Put it on your GitHub

1. Create a new **public** repository on github.com, e.g. `ascii-museum`. Don't add a README (this folder already has one).
2. Push this folder:

   ```bash
   cd ascii-museum
   git init
   git add .
   git commit -m "Open the ASCII Museum with The Kiss"
   git branch -M main
   git remote add origin https://github.com/<your-username>/ascii-museum.git
   git push -u origin main
   ```

3. In the repo on GitHub, go to **Settings → Pages**. Under *Build and deployment*, set **Source: Deploy from a branch**, **Branch: `main`**, folder **`/ (root)`**, then click Save.
4. After a minute or two, the museum is live at `https://<your-username>.github.io/ascii-museum/`.

A painting can be linked to directly: `.../ascii-museum/#the-kiss` opens The Kiss.

## Project layout

```
ascii-museum/
├── index.html            the gallery hall + the viewer
├── css/museum.css        all styling
├── js/exhibits.js        ← the collection: edit this to add paintings
├── js/museum.js          wall scrolling, live previews, viewer
└── exhibits/
    └── _template/        starter ASCII renderer for your own artworks
```

## Adding the next painting

1. Copy `exhibits/_template/` to `exhibits/<painting-name>/` (e.g. `exhibits/starry-night/`).
2. Replace `drawScene()` in its `index.html` with your drawing. Open `http://localhost:8000/exhibits/starry-night/` to see it on its own while you work.
3. Add an entry to `js/exhibits.js`:

   ```js
   {
     id: 'starry-night',
     title: 'The Starry Night',
     artist: 'Vincent van Gogh',
     year: '1889',
     medium: 'Oil on canvas',
     home: 'MoMA, New York',
     blurb: 'A short museum-placard description.',
     src: 'exhibits/starry-night/',
     preview: { width: 800, height: 800 },
     credit: { text: 'ASCII animation by <you>' },
   },
   ```

4. Lower `EMPTY_FRAMES` by one so a "coming soon" frame is replaced by the new work.

**Choosing paintings:** stick to works that are in the public domain (generally, artists who died more than 70 years ago, like Klimt, Van Gogh, Vermeer, Hokusai or Monet). Modern works such as Picasso, Dalí, Warhol or Kahlo are still under copyright.

## Credits

- *The Kiss* ASCII animation is **"Liebespaar" by Akshay Abraham** ([repo](https://github.com/akshay-abraham/liebespaar), [live](https://akshay-abraham.github.io/liebespaar/)). The museum loads it from its hosted page rather than copying its code: part of that code was transcribed from [@alpersahintech](https://www.instagram.com/alpersahintech/)'s work, and those rights stay with that author. It's credited on the painting's placard.
- The original paintings are in the public domain.
- The museum code in this repository is MIT licensed (see `LICENSE`).
