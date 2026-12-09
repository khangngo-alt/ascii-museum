/*
 * The museum's collection.
 *
 * To add a painting, add one object to EXHIBITS. Order here = order on the wall.
 *
 *   id        unique slug, also used in the URL (#the-kiss opens it directly)
 *   src       the page that draws the ASCII artwork. Either:
 *               - a local folder in this repo, e.g. "exhibits/starry-night/"
 *               - an external hosted page, e.g. "https://someone.github.io/art/"
 *   preview   how the live thumbnail on the wall is cropped from that page.
 *               width/height = the size the page is rendered at,
 *               crop = the rectangle of that page shown inside the frame.
 *             Leave preview out to show the full page, scaled to fit.
 *   credit    who made the ASCII version (always credit the creator).
 */
window.EXHIBITS = [
  {
    id: 'the-kiss',
    title: 'The Kiss',
    original: 'Der Kuss',
    artist: 'Gustav Klimt',
    year: '1907–1908',
    medium: 'Oil and gold leaf on canvas',
    home: 'Belvedere, Vienna',
    blurb:
      'Painted at the height of Klimt’s “Golden Period,” two lovers kneel at the edge of a ' +
      'flowered cliff, wrapped in a single gold cloak. His robe is built from black and white ' +
      'rectangles; hers blooms with circles. In this version, every flake of gold leaf is a character.',
    src: 'https://akshay-abraham.github.io/liebespaar/',
    preview: { width: 720, height: 900, crop: { x: 0, y: 78, w: 720, h: 744 } },
    credit: {
      text: 'ASCII animation: “Liebespaar” by Akshay Abraham',
      url: 'https://github.com/akshay-abraham/liebespaar',
    },
  },
];

// Empty frames that hang after the collection, waiting for future works.
window.EMPTY_FRAMES = 3;
