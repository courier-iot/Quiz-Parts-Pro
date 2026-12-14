// Quiz Parts Pro — categories and their filters.
// Each option has a display name and a "q" search term that gets added to the query.
// To add a category, copy one of the blocks below.

(function () {
  // Build options from ["Name", "search terms"] pairs (terms default to the name).
  const opts = (list) => list.map((x) => {
    const [name, q] = Array.isArray(x) ? x : [x, x];
    return { id: name.toLowerCase().replace(/[^a-z0-9]+/g, '-'), name, q: q.toLowerCase() };
  });

  const REGIONS = opts([
    'Europe', 'Asia', 'Africa', ['North America', 'north america'], ['South America', 'south america'],
    'Oceania', ['Middle East', 'middle east'], 'Caribbean'
  ]);

  const TMDB_GENRES = [
    { id: 'action', name: 'Action', movie: 28, tv: 10759 },
    { id: 'adventure', name: 'Adventure', movie: 12, tv: 10759 },
    { id: 'animation', name: 'Animation', movie: 16, tv: 16 },
    { id: 'comedy', name: 'Comedy', movie: 35, tv: 35 },
    { id: 'crime', name: 'Crime', movie: 80, tv: 80 },
    { id: 'documentary', name: 'Documentary', movie: 99, tv: 99 },
    { id: 'drama', name: 'Drama', movie: 18, tv: 18 },
    { id: 'family', name: 'Family', movie: 10751, tv: 10751 },
    { id: 'fantasy', name: 'Fantasy', movie: 14, tv: 10765 },
    { id: 'horror', name: 'Horror', movie: 27, tv: null },
    { id: 'kids', name: 'Kids', movie: null, tv: 10762 },
    { id: 'music', name: 'Music', movie: 10402, tv: null },
    { id: 'mystery', name: 'Mystery', movie: 9648, tv: 9648 },
    { id: 'reality', name: 'Reality', movie: null, tv: 10764 },
    { id: 'romance', name: 'Romance', movie: 10749, tv: null },
    { id: 'scifi', name: 'Science Fiction', movie: 878, tv: 10765 },
    { id: 'thriller', name: 'Thriller', movie: 53, tv: null },
    { id: 'war', name: 'War', movie: 10752, tv: 10768 },
    { id: 'western', name: 'Western', movie: 37, tv: 37 }
  ].map((g) => ({ ...g, q: g.name.toLowerCase() }));

  const DECADES = [];
  for (let y = 1940; y <= 2020; y += 10) {
    DECADES.push({ id: `d${y}`, name: `${y}s`, from: y, to: y + 9, q: '' });
  }

  const PICTURES = [
    {
      id: 'movies', name: 'Movies & TV', q: 'film', sources: ['tmdb', 'openverse', 'wikimedia'],
      filters: [
        { id: 'type', name: 'Type', noAny: true, default: 'movie', options: [
          { id: 'movie', name: 'Movies', q: 'movie' }, { id: 'tv', name: 'TV shows', q: 'television' }] },
        { id: 'genre', name: 'Genre', options: TMDB_GENRES },
        { id: 'decade', name: 'Decade', options: DECADES },
        { id: 'image', name: 'Image', noAny: true, default: 'poster', options: [
          { id: 'poster', name: 'Posters', q: 'poster' }, { id: 'backdrop', name: 'Scenes / stills', q: 'scene' }] }
      ]
    },
    {
      id: 'food', name: 'Food & Drink', q: 'food', sources: ['openverse', 'wikimedia'],
      filters: [
        { id: 'cuisine', name: 'Cuisine', options: opts(['Italian', 'Japanese', 'Chinese', 'Mexican', 'Indian', 'French',
          'Thai', 'Greek', 'Spanish', 'Korean', 'Vietnamese', 'American', 'Middle Eastern', 'Caribbean', 'German',
          'British', 'Ethiopian', 'Brazilian', 'Canadian', 'Turkish']) },
        { id: 'type', name: 'Type', options: opts([['Main dish', 'dish'], 'Dessert', 'Fruit', 'Vegetable', 'Cheese',
          'Bread', 'Candy', ['Snack', 'snack food'], 'Drink', 'Cocktail', 'Street food', 'Breakfast', 'Soup', 'Seafood',
          ['Fast food', 'fast food']]) }
      ]
    },
    {
      id: 'landmarks', name: 'Landmarks', q: 'landmark', sources: ['wikimedia', 'openverse'],
      filters: [
        { id: 'region', name: 'Region', options: REGIONS },
        { id: 'type', name: 'Type', options: opts(['Monument', 'Tower', 'Bridge', 'Castle', 'Palace', 'Temple',
          'Cathedral', 'Mosque', 'Statue', 'Skyscraper', 'Stadium', 'Ruins', ['Natural wonder', 'mountain waterfall'],
          'Lighthouse', 'Museum']) }
      ]
    },
    {
      id: 'animals', name: 'Animals', q: 'animal', sources: ['openverse', 'wikimedia'],
      filters: [
        { id: 'group', name: 'Group', options: opts(['Mammal', 'Bird', 'Reptile', 'Amphibian', 'Fish', 'Insect',
          ['Sea life', 'marine animal'], ['Dog breed', 'dog'], ['Cat breed', 'cat'], ['Farm animal', 'farm animal'],
          ['Dinosaur', 'dinosaur skeleton']]) },
        { id: 'habitat', name: 'Habitat', options: opts(['Jungle', 'Savanna', 'Ocean', 'Arctic', 'Desert', 'Forest',
          'Farm', 'Wetland', 'Mountain']) },
        { id: 'region', name: 'Region', options: REGIONS }
      ]
    },
    {
      id: 'flags', name: 'Flags', q: 'flag', sources: ['wikimedia', 'openverse'], wikiFiletype: 'drawing',
      filters: [
        { id: 'kind', name: 'Kind', options: opts([['Country flags', 'flag of'], ['US state flags', 'flag of state'],
          ['Canadian provinces', 'flag of province canada'], ['City flags', 'flag of city'], ['Historical flags', 'historical flag']]) },
        { id: 'region', name: 'Region', options: REGIONS }
      ]
    },
    {
      id: 'art', name: 'Famous Art', q: 'painting', sources: ['wikimedia', 'openverse'],
      filters: [
        { id: 'style', name: 'Style', options: opts(['Renaissance', 'Baroque', 'Impressionism', 'Post-impressionism',
          'Cubism', 'Surrealism', 'Romanticism', ['Ukiyo-e', 'ukiyo-e woodblock'], 'Realism', 'Expressionism']) },
        { id: 'medium', name: 'Medium', options: opts([['Painting', 'painting'], 'Sculpture', 'Mosaic', 'Fresco', 'Drawing']) }
      ]
    },
    {
      id: 'space', name: 'Space', q: 'space', sources: ['wikimedia', 'openverse'],
      filters: [
        { id: 'subject', name: 'Subject', options: opts(['Planet', ['Moon', 'moon lunar'], 'Galaxy', 'Nebula', 'Star',
          'Comet', ['Rocket', 'rocket launch'], ['Astronaut', 'astronaut'], ['Space station', 'space station'],
          ['Telescope image', 'hubble'], ['Mars rover', 'mars rover']]) }
      ]
    },
    {
      id: 'sports', name: 'Sports', q: 'sport', sources: ['openverse', 'wikimedia'],
      filters: [
        { id: 'sport', name: 'Sport', options: opts(['Hockey', 'Soccer', 'Basketball', 'Baseball', ['Football', 'american football'],
          'Tennis', 'Golf', 'Curling', 'Skiing', 'Swimming', 'Cycling', 'Boxing', 'Rugby', 'Cricket', 'Volleyball',
          ['Track & field', 'athletics'], 'Figure skating', 'Snowboarding']) },
        { id: 'thing', name: 'Show', options: opts([['Equipment', 'equipment ball'], ['Stadium / arena', 'stadium'],
          ['Action shot', 'game'], ['Trophy', 'trophy']]) }
      ]
    },
    {
      id: 'vehicles', name: 'Vehicles', q: 'vehicle', sources: ['openverse', 'wikimedia'],
      filters: [
        { id: 'type', name: 'Type', options: opts([['Car', 'car'], ['Classic car', 'classic car'], 'Truck', 'Motorcycle',
          'Train', 'Airplane', 'Helicopter', 'Ship', 'Boat', 'Bicycle', 'Tractor', ['Emergency vehicle', 'fire truck ambulance']]) },
        { id: 'make', name: 'Make', options: opts(['Ford', 'Chevrolet', 'Toyota', 'Honda', 'Volkswagen', 'BMW', 'Mercedes-Benz',
          'Ferrari', 'Lamborghini', 'Porsche', 'Tesla', 'Jeep', 'Dodge', 'Nissan', 'Boeing', 'Airbus']) }
      ]
    },
    {
      id: 'nature', name: 'Nature', q: 'nature', sources: ['openverse', 'wikimedia'],
      filters: [
        { id: 'subject', name: 'Subject', options: opts(['Flower', 'Tree', 'Mountain', 'Waterfall', 'Volcano', 'Desert',
          'Beach', 'Lake', 'Cave', 'Glacier', ['Northern lights', 'aurora'], 'Mushroom', 'Gemstone', 'Rock']) },
        { id: 'region', name: 'Region', options: REGIONS }
      ]
    },
    {
      id: 'cities', name: 'Cities & Countries', q: 'city', sources: ['wikimedia', 'openverse'],
      filters: [
        { id: 'view', name: 'View', options: opts([['Skyline', 'skyline'], ['Street scene', 'street'], ['Aerial view', 'aerial view'],
          ['Map', 'map'], ['At night', 'night']]) },
        { id: 'region', name: 'Region', options: REGIONS }
      ]
    },
    {
      id: 'instruments', name: 'Instruments', q: 'musical instrument', sources: ['openverse', 'wikimedia'],
      filters: [
        { id: 'family', name: 'Family', options: opts([['Strings', 'string instrument'], ['Brass', 'brass instrument'],
          ['Woodwind', 'woodwind instrument'], ['Percussion', 'percussion drum'], ['Keyboard', 'piano keyboard'],
          ['Folk / world', 'traditional instrument']]) }
      ]
    },
    {
      id: 'objects', name: 'Everyday Objects', q: 'object', sources: ['openverse', 'wikimedia'],
      filters: [
        { id: 'room', name: 'Where', options: opts([['Kitchen', 'kitchen utensil'], ['Tools', 'tool'], ['Office', 'office supplies'],
          ['Toys', 'toy'], ['Retro tech', 'vintage electronics'], ['Clothing', 'clothing'], ['Close-up / macro', 'macro close-up']]) }
      ]
    },
    {
      id: 'history', name: 'History', q: 'historical', sources: ['wikimedia', 'openverse'],
      filters: [
        { id: 'era', name: 'Era', options: opts([['Ancient Egypt', 'ancient egypt'], ['Ancient Greece', 'ancient greece'],
          ['Ancient Rome', 'ancient rome'], 'Medieval', 'Renaissance', ['1800s', '19th century'], ['Early 1900s', 'early 20th century'],
          ['1950s', '1950s'], ['1970s', '1970s'], ['1980s', '1980s']]) },
        { id: 'subject', name: 'Subject', options: opts(['Invention', 'Artifact', 'Architecture', 'Coin', 'Poster', 'Photograph']) }
      ]
    }
  ];

  const LENGTHS = [
    { id: 'tiny', name: 'Under 10 sec', min: 0, max: 10000 },
    { id: 'short', name: 'Under 1 min', min: 0, max: 60000 },
    { id: 'medium', name: '1 to 3 min', min: 60000, max: 180000 },
    { id: 'long', name: 'Over 3 min', min: 180000, max: Infinity }
  ];

  const SOUNDS = [
    {
      id: 'music', name: 'Music', q: 'music', ovCategory: 'music',
      filters: [
        { id: 'genre', name: 'Genre', options: opts(['Cinematic', 'Electronic', 'Rock', 'Pop', 'Jazz', 'Classical', 'Ambient',
          ['Hip hop', 'hip hop'], 'Funk', ['Lo-fi', 'lofi'], 'Country', 'Folk', 'Blues', 'Reggae', 'Chiptune', 'Orchestral',
          'Piano', 'Acoustic', 'Disco', 'Metal']) },
        { id: 'mood', name: 'Mood', options: opts(['Upbeat', 'Happy', 'Energetic', 'Dramatic', 'Suspense', 'Tense', 'Calm',
          'Epic', 'Funny', 'Mysterious', 'Sad', 'Retro']) },
        { id: 'length', name: 'Length', options: LENGTHS }
      ]
    },
    {
      id: 'gameshow', name: 'Game Show Sounds', q: '', ovCategory: 'sound_effect', defaultText: 'buzzer',
      filters: [
        { id: 'sound', name: 'Sound', noAny: true, default: 'buzzer', options: opts(['Buzzer', ['Correct / ding', 'ding correct'],
          ['Wrong answer', 'wrong answer'], 'Applause', ['Cheering crowd', 'crowd cheer'], 'Drumroll', ['Clock ticking', 'clock ticking'],
          ['Timer beep', 'beep timer'], ['Countdown', 'countdown'], 'Fanfare', ['Whoosh / transition', 'whoosh'],
          ['Suspense sting', 'suspense sting'], 'Bell', ['Audience laugh', 'audience laughter'], ['Gasp / ooh', 'crowd gasp'],
          ['Cash register', 'cash register'], ['Slot machine / win', 'slot machine win'], 'Gong', 'Airhorn']) },
        { id: 'length', name: 'Length', options: LENGTHS }
      ]
    },
    {
      id: 'animals', name: 'Animal Sounds', q: 'animal', ovCategory: 'sound_effect',
      filters: [
        { id: 'animal', name: 'Animal', options: opts([['Dog', 'dog bark'], ['Cat', 'cat meow'], ['Lion', 'lion roar'], 'Cow',
          'Rooster', 'Horse', 'Elephant', 'Owl', 'Frog', ['Wolf', 'wolf howl'], ['Bird song', 'bird song'], 'Duck', 'Pig', 'Sheep',
          'Goat', 'Monkey', 'Crow', 'Seagull', 'Whale', ['Bee', 'bee buzz'], 'Cricket', 'Loon', 'Goose', 'Snake hiss']) },
        { id: 'length', name: 'Length', options: LENGTHS }
      ]
    },
    {
      id: 'everyday', name: 'Everyday Sounds', q: '', ovCategory: 'sound_effect', defaultText: 'doorbell',
      filters: [
        { id: 'sound', name: 'Sound', noAny: true, default: 'doorbell', options: opts(['Doorbell', ['Phone ringing', 'phone ring'],
          ['Car horn', 'car horn'], ['Train', 'train'], ['Typing', 'keyboard typing'], ['Microwave', 'microwave'], ['Kettle', 'kettle whistle'],
          ['Door creak', 'door creak'], 'Footsteps', ['Glass breaking', 'glass break'], ['Camera shutter', 'camera shutter'],
          ['Zipper', 'zipper'], ['Popcorn', 'popcorn'], ['Vacuum', 'vacuum cleaner'], ['Alarm clock', 'alarm clock'], ['Siren', 'siren'],
          ['Coins', 'coins'], ['Pouring water', 'pouring water'], ['Can opening', 'soda can open'], ['Dial-up modem', 'modem']]) },
        { id: 'length', name: 'Length', options: LENGTHS }
      ]
    },
    {
      id: 'instruments', name: 'Instruments', q: 'instrument', ovCategory: '',
      filters: [
        { id: 'instrument', name: 'Instrument', options: opts(['Piano', 'Guitar', ['Electric guitar', 'electric guitar'], 'Violin',
          'Cello', 'Drums', 'Trumpet', 'Saxophone', 'Flute', 'Harp', 'Bagpipes', 'Organ', 'Banjo', 'Ukulele', 'Accordion',
          'Harmonica', 'Xylophone', 'Synthesizer', 'Didgeridoo', 'Sitar']) },
        { id: 'length', name: 'Length', options: LENGTHS }
      ]
    },
    {
      id: 'nature', name: 'Nature & Weather', q: 'nature', ovCategory: 'sound_effect',
      filters: [
        { id: 'sound', name: 'Sound', options: opts(['Rain', 'Thunder', 'Wind', ['Ocean waves', 'ocean waves'], 'River', ['Fire', 'fire crackling'],
          ['Forest', 'forest ambience'], 'Waterfall', ['Blizzard', 'snow storm'], ['Volcano', 'volcano']]) },
        { id: 'length', name: 'Length', options: LENGTHS }
      ]
    },
    {
      id: 'machines', name: 'Vehicles & Machines', q: 'machine', ovCategory: 'sound_effect',
      filters: [
        { id: 'sound', name: 'Sound', options: opts([['Car engine', 'car engine'], 'Motorcycle', ['Airplane', 'airplane'],
          'Helicopter', ['Train horn', 'train horn'], ['Ship horn', 'ship horn'], 'Robot', ['Laser', 'laser'], ['Spaceship', 'spaceship'],
          ['Factory', 'factory'], 'Drill', 'Chainsaw', ['Arcade', 'arcade game']]) },
        { id: 'length', name: 'Length', options: LENGTHS }
      ]
    },
    {
      id: 'voices', name: 'People & Crowds', q: 'people', ovCategory: 'sound_effect',
      filters: [
        { id: 'sound', name: 'Sound', options: opts(['Laughter', 'Applause', 'Crowd', 'Whistle', 'Clapping', ['Stadium crowd', 'stadium crowd'],
          ['Baby', 'baby'], ['Kids playing', 'children playing'], 'Cough', 'Sneeze', 'Snoring', ['Heartbeat', 'heartbeat']]) },
        { id: 'length', name: 'Length', options: LENGTHS }
      ]
    }
  ];

  const LICENSES = [
    { id: 'any', name: 'Any Creative Commons' },
    { id: 'commercial', name: 'OK for commercial use' },
    { id: 'pd', name: 'Public domain only' }
  ];

  const SOURCE_NAMES = {
    openverse: 'Openverse',
    wikimedia: 'Wikimedia Commons',
    tmdb: 'TMDB'
  };

  const SOUND_PROVIDERS = [
    { id: 'all', name: 'All Openverse' },
    { id: 'jamendo', name: 'Jamendo' },
    { id: 'freesound', name: 'Freesound' },
    { id: 'wikimedia_audio', name: 'Wikimedia' },
    { id: 'ccmixter', name: 'ccMixter' }
  ];

  window.CATALOG = { PICTURES, SOUNDS, LICENSES, SOURCE_NAMES, SOUND_PROVIDERS };
})();
