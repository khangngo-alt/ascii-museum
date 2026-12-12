/*
 * The museum's collection.
 *
 * To add a painting, add one object to EXHIBITS. Order here = order on the wall.
 *
 *   id        unique slug, also used in the URL (#the-kiss opens it directly)
 *   src       the page that draws the ASCII artwork. Either:
 *               - a local folder in this repo, e.g. "exhibits/starry-night/"
 *               - an external hosted page, e.g. "https://someone.github.io/art/"
 *   previewSrc (optional) a different page for the wall thumbnail, e.g. a
 *             canvas-only view of the artwork. Defaults to src.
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
  {
    id: 'the-starry-night',
    title: 'The Starry Night',
    original: 'De sterrennacht',
    artist: 'Vincent van Gogh',
    year: '1889',
    medium: 'Oil on canvas',
    home: 'Museum of Modern Art, New York',
    blurb:
      'Painted in June 1889 from his window at the asylum in Saint-R\u00e9my-de-Provence, just before ' +
      'sunrise. The village was added from imagination. Here the wind is a field of brush-stroke ' +
      'characters (- \\ | /) that bend around the great double swirl, and every star breathes in rings.',
    src: 'exhibits/starry-night/',
    previewSrc: 'exhibits/starry-night/?frame',
    preview: { width: 960, height: 768 },
    credit: { text: 'ASCII animation: original for The ASCII Museum' },
  },
  {
    id: 'mona-lisa',
    title: 'Mona Lisa',
    original: 'La Gioconda',
    artist: 'Leonardo da Vinci',
    year: 'c. 1503\u20131519',
    medium: 'Oil on poplar panel',
    home: 'Mus\u00e9e du Louvre, Paris',
    blurb:
      'Leonardo blurred every edge with sfumato \u2014 smoky, gradual shading \u2014 so her smile seems to ' +
      'shift depending on where you look. This version leans on that: move around and her eyes follow ' +
      'you; look straight at her mouth and the smile fades, then returns when you look away.',
    src: 'exhibits/mona-lisa/',
    previewSrc: 'exhibits/mona-lisa/?frame',
    preview: { width: 660, height: 960 },
    credit: { text: 'ASCII animation: original for The ASCII Museum' },
  },
  {
    id: 'dogs-playing-poker',
    title: 'A Friend in Need',
    original: 'from the \u201cDogs Playing Poker\u201d series',
    artist: 'Cassius Marcellus Coolidge',
    year: '1903',
    medium: 'Oil on canvas',
    blurb:
      'One of sixteen paintings Coolidge made for Brown & Bigelow to advertise cigars \u2014 and the most ' +
      'famous: while everyone above the table keeps a poker face, a bulldog slips an ace to his partner ' +
      'with his hind paw. Watch under the table. The Great Dane is.',
    src: 'exhibits/dogs-playing-poker/',
    previewSrc: 'exhibits/dogs-playing-poker/?frame',
    preview: { width: 980, height: 700 },
    credit: { text: 'ASCII animation: original for The ASCII Museum' },
  },
  {
    id: 'the-scream',
    title: 'The Scream',
    original: 'Skrik',
    artist: 'Edvard Munch',
    year: '1893',
    medium: 'Tempera and crayon on cardboard',
    home: 'National Museum, Oslo',
    blurb:
      'Munch described walking at sunset when the sky turned blood red and he sensed \u201can infinite ' +
      'scream passing through nature.\u201d People often read the red lines as sound waves. Here they are: ' +
      'every scream sends rings of sound through the sky, the fjord and the bridge. Tap to make him scream.',
    src: 'exhibits/the-scream/',
    previewSrc: 'exhibits/the-scream/?frame',
    preview: { width: 742, height: 900 },
    credit: { text: 'ASCII animation: original for The ASCII Museum' },
  },
  {
    id: 'impression-sunrise',
    title: 'Impression, Sunrise',
    original: 'Impression, soleil levant',
    artist: 'Claude Monet',
    year: '1872',
    medium: 'Oil on canvas',
    home: 'Mus\u00e9e Marmottan Monet, Paris',
    blurb:
      'Monet\u2019s view of the harbor at Le Havre at dawn gave a whole movement its name: a critic mocked ' +
      'it as a mere \u201cimpression,\u201d and the Impressionists adopted the word. Nothing is outlined \u2014 the ' +
      'ships dissolve into fog and the sun\u2019s orange path breaks into dabs. Here the sun rises as it builds; ' +
      'move over the water to stir it.',
    src: 'exhibits/impression-sunrise/',
    previewSrc: 'exhibits/impression-sunrise/?frame',
    preview: { width: 945, height: 720 },
    credit: { text: 'ASCII animation: original for The ASCII Museum' },
  },
  {
    id: 'japanese-bridge',
    title: 'Water Lilies and Japanese Bridge',
    original: 'Nymph\u00e9as et pont japonais',
    artist: 'Claude Monet',
    year: '1899',
    medium: 'Oil on canvas',
    home: 'Princeton University Art Museum',
    blurb:
      'Monet dug his lily pond at Giverny and built this arched footbridge over it, then painted it ' +
      'about eighteen times. In this first version the bridge is a green arc under a wall of leaves, ' +
      'with no sky or horizon at all. Here the leaves sway and dappled light drifts over the pond. ' +
      'Three frogs hop between the pads, sending ripples through the lilies, and eat the flies. Tap a frog to make it hop, or tap the water to drop in a fly.',
    src: 'exhibits/japanese-bridge/',
    previewSrc: 'exhibits/japanese-bridge/?frame',
    preview: { width: 912, height: 960 },
    credit: { text: 'ASCII animation: original for The ASCII Museum' },
  },
];

// Empty frames that hang after the collection, waiting for future works.
window.EMPTY_FRAMES = 0;
