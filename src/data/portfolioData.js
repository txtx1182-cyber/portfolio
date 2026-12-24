/**
 * Single editable data file for Ayush Kalyan Raut's portfolio.
 * Update profile details, interactive sequences, archive entries, R&D logs,
 * skills, and asset attributions here.
 *
 * Content integrity notes:
 * - Only verified repository / demo URLs are included.
 * - Do not add invented metrics, accuracy scores, awards, or contact details.
 * - EODOSS storm visualization and Kepler transit are explicitly illustrative.
 * - Martian Jezero terrain mesh uses real NASA MGS MOLA 128ppd MEGDR elevation data.
 */

export const PROFILE = {
  name: 'Ayush Kalyan Raut',
  callsign: 'AYUSH KALYAN RAUT',
  roleLine: 'Second-Year Artificial Intelligence and Data Science Engineering Student',
  headline: 'Intelligent systems for science and exploration.',
  description:
    'Building applied machine learning tools, planetary terrain interfaces, and disaster-response systems.',
  githubUrl: 'https://github.com/txtx1182-cyber',
  githubHandle: 'txtx1182-cyber',
  email: 'txtx1182@gmail.com',
  emailUrl: 'mailto:txtx1182@gmail.com',
  yearLabel: 'SE / Second Year',
  institution: "JSPM's JSCOE, Hadapsar, SPPU",
  institutionNote: 'Second-Year Artificial Intelligence and Data Science Engineering Student',
  aboutParagraphs: [
    "I am Ayush Kalyan Raut, a Second-Year Artificial Intelligence and Data Science engineering student at JSPM's JSCOE, Hadapsar, affiliated with Savitribai Phule Pune University (SPPU). My work sits at the intersection of applied machine learning, scientific computing, and space technology.",
    'I focus on technical problems grounded in real data — analyzing astronomical time series, visualizing planetary elevation for surface exploration, and shaping clear operational interfaces for disaster-response coordination.',
    'Outside coursework, I prototype software systems, explore local AI tooling, and document long-horizon hardware and aerospace studies in the R&D log above.',
  ],
};

export const NAV_ITEMS = [
  { id: 'sequences', label: 'Work', code: '01' },
  { id: 'archive', label: 'Archive', code: '02' },
  { id: 'rnd', label: 'R&D', code: '03' },
  { id: 'about', label: 'About', code: '04' },
];

export const FEATURED_SEQUENCES = [
  {
    id: 'eodoss-resq',
    indexLabel: '01',
    code: 'EARTH OBSERVATION · DISASTER RESPONSE',
    title: 'EODOSS / RESQ',
    subtitle: 'ORBIT → OBSERVATION → ANALYSIS → RESPONSE',
    status: 'Live Demo',
    sequenceType: 'eodoss',
    disclosure: 'Illustrative storm visualization — not live meteorological data.',
    chapters: [
      {
        id: 'orbit',
        label: 'Orbit',
        title: 'Satellite surveillance pass',
        caption: 'An Earth-observation platform tracks along a sunlit orbital arc past the atmospheric limb and night-lit continents.',
      },
      {
        id: 'approach',
        label: 'Approach',
        title: 'Sweeping orbital descent',
        caption: 'Pulling away from the spacecraft widens into a planetary view across layered cloud decks, shallow continental shelves, and dusk scatter.',
      },
      {
        id: 'cyclone',
        label: 'Cyclone',
        title: 'Cyclonic system observation',
        caption: 'Focusing over the ocean reveals an illustrative rotating storm eye, multi-band cloud arms, and subtle satellite observation geometry.',
      },
      {
        id: 'response',
        label: 'Response',
        title: 'Response intelligence overlay',
        caption: 'Restrained trajectory corridors and coastal coordination nodes frame how EODOSS structures flood and cyclone response workflows.',
      },
    ],
    caseStudy: {
      summary:
        'EODOSS / RESQ is a disaster-response coordination web platform built around floods and cyclones. It aims to present situational awareness and response workflows with clarity under high-stress operational conditions.',
      highlights: [
        'Dedicated focus on flood and cyclone response coordination workflows',
        'High-contrast geospatial interface designed for rapid visual scanning',
        'Deployed live for interactive exploration alongside open source code',
      ],
      stack: ['React', 'Disaster Response', 'Geospatial UI'],
      demoUrl: 'https://eodoss-1.onrender.com',
      repoUrl: 'https://github.com/txtx1182-cyber/EODOSS',
      note: 'This 3D orbital sequence is an illustrative visualization demonstrating operational context rather than live weather feeds or real-time telemetry.',
      nextEarthLink: { href: '#liss-iv-sar', label: 'Continue Earth orbit → LISS-IV + SAR' },
    },
  },
  {
    id: 'liss-iv-sar',
    indexLabel: '02',
    code: 'EARTH OBSERVATION · OPTICAL + RADAR',
    title: 'LISS-IV + SAR',
    subtitle: 'Shared Earth transition — comparing passive optical and active radar sensing.',
    status: 'Exploration',
    sequenceType: 'liss-sar',
    disclosure: 'Illustrative study region & sensing geometry — no real LISS-IV/SAR rasters bundled yet.',
    chapters: [
      {
        id: 'transit',
        label: 'Globe',
        title: 'Orbital handoff across Earth',
        caption: 'Pulling back from the Bay of Bengal rotates the shared Earth globe westward to an illustrative peninsular study sector (placeholder AOI).',
      },
      {
        id: 'optical',
        label: 'LISS-IV',
        title: 'Passive optical observation',
        caption: 'In daylight, LISS-IV records reflected solar radiance — highlighting land cover and surface color, while dense cloud decks can obscure ground targets.',
      },
      {
        id: 'sar',
        label: 'SAR',
        title: 'Active microwave radar pass',
        caption: 'Rotating toward darkness illustrates how Synthetic Aperture Radar transmits its own pulses to measure backscatter day or night and through many cloud conditions. Visible city lights only indicate night — they are not SAR imagery.',
      },
    ],
    caseStudy: {
      summary:
        'A remote-sensing exploration comparing passive optical imagery (LISS-IV) with active Synthetic Aperture Radar (SAR) backscatter to understand how complementary sensing modalities inform surface analysis.',
      highlights: [
        'Objective: examine how optical reflectance and radar backscatter complement each other over shared terrain',
        'Planned workflow: dataset ingestion → spatial co-registration → optical vs. SAR comparison',
        'No real LISS-IV/SAR GeoTIFF datasets or repository URL are bundled in this workspace yet — comparison plates below are clearly marked illustrative',
      ],
      stack: ['Remote Sensing', 'LISS-IV Optical', 'SAR Backscatter', 'Earth Observation'],
      demoUrl: null,
      repoUrl: null,
      showOpticalSarCompare: true,
      note: 'Optical-vs-SAR compares two sensor modalities rather than temporal before/after change detection. Replace the illustrative study AOI and SVG plates in portfolioData.js / OpticalSarCompare.jsx once real project rasters are available.',
    },
  },
  {
    id: 'martian-expedition-intelligence',
    indexLabel: '03',
    code: 'PLANETARY SCIENCE · GEOSPATIAL',
    title: 'Martian Expedition Intelligence',
    subtitle: 'Greater Jezero Crater mapping, real MOLA elevation, and traverse planning.',
    status: 'Live Demo',
    sequenceType: 'martian',
    disclosure: 'Terrain mesh decoded from real NASA MGS MOLA 128ppd elevation data (18°–19°N, 77°–78°E).',
    chapters: [
      {
        id: 'approach',
        label: 'Mars',
        title: 'Approach to Jezero',
        caption: 'Orbital approach toward Greater Jezero Crater on the western margin of Isidis Planitia (18.45°N, 77.40°E).',
      },
      {
        id: 'terrain',
        label: 'Terrain',
        title: 'MOLA 128ppd elevation relief',
        caption: 'Real NASA Mars Global Surveyor MOLA laser altimetry (MEGT44N000HB.IMG, −2907 m to −1402 m) reveals the western rim and basin floor.',
      },
      {
        id: 'route',
        label: 'Route',
        title: 'Contours & traverse corridor',
        caption: 'Elevation contour bands illuminate verified Jezero targets T1 through T9 across the floor, delta front, Neretva inflow, and rim uplands.',
      },
    ],
    caseStudy: {
      summary:
        'An interactive Mars cartography and astronaut traverse-planning platform centered on Greater Jezero Crater. Combines planetary basemap layers, elevation profiling, geological target dossiers, and route comparisons.',
      highlights: [
        'Verified regional targets (T1–T9) anchored to Mars 2000 planetocentric coordinates',
        'Real NASA MGS MOLA 128ppd elevation tile (5,485 direct-shot bins across 128×128 grid)',
        'Built for NASA Space Apps Challenge 2026 exploration workflows',
      ],
      stack: ['React', 'Leaflet', 'MOLA MEGDR', 'Mars Cartography'],
      demoUrl: 'https://martian-expedition-intelligence.onrender.com/',
      repoUrl: 'https://github.com/txtx1182-cyber/martian-expedition-intelligence',
      image: '/images/martian-delta.jpg',
      imageAlt: 'Orbital view of layered Martian delta and cratered plains from Martian Expedition Intelligence assets',
      imageCaption: 'Jezero delta orbital plate · Martian Expedition Intelligence project asset',
      note: 'Vertical relief in the 3D terrain mesh is exaggerated for readability. Traverse lines are illustrative planning paths, not NASA-certified safe routes.',
    },
  },
  {
    id: 'kepler-exoplanet-classifier',
    indexLabel: '04',
    code: 'ASTROPHYSICS · APPLIED ML',
    title: 'Kepler Exoplanet Classifier',
    subtitle: 'Transit-signal analysis and ML triage of exoplanet candidates.',
    status: 'Repository',
    sequenceType: 'kepler',
    disclosure: 'Illustrative stellar transit geometry — no fabricated accuracy scores.',
    chapters: [
      {
        id: 'system',
        label: 'System',
        title: 'Star & orbital plane',
        caption: 'An orbiting exoplanet circles a luminous host star along a narrow, inclined track observed from afar.',
      },
      {
        id: 'transit',
        label: 'Transit',
        title: 'Synchronized photometric dip',
        caption: 'As the planet crosses the stellar disk edge-on, measured relative flux drops in real time — the core physical signal behind transit detection.',
      },
      {
        id: 'workflow',
        label: 'Pipeline',
        title: 'Candidate classification workflow',
        caption: 'Light-curve observations feed feature exploration and supervised ML classification to separate plausible candidates from false positives.',
      },
    ],
    caseStudy: {
      summary:
        'A machine learning workflow for classifying exoplanet candidates using Kepler mission observations. Focuses on structured scientific feature exploration, transit-signal reasoning, and transparent candidate triage.',
      highlights: [
        'Observation ingestion → feature exploration → candidate classification pipeline',
        'Motivated by real transit photometry and orbital dimming geometry',
        'Open source Python repository with no exaggerated or unverified score claims',
      ],
      stack: ['Python', 'NumPy', 'Pandas', 'Applied ML'],
      demoUrl: null,
      repoUrl: 'https://github.com/txtx1182-cyber/kepler_exoplanet_classifier',
      note: 'The transit light curve above is synchronized to the 3D planet position as an illustrative physical model, not a live Kepler telemetry plot.',
    },
  },
];

// Real verified Jezero targets extracted from Martian Expedition Intelligence dossier
export const JEZERO_TRAVERSE_TARGETS = [
  { id: 'T1', label: 'Octavia E. Butler LZ', lat: 18.4446, lng: 77.4509, elevM: -2569.9 },
  { id: 'T2', label: 'Séítah Formation', lat: 18.4325, lng: 77.4407, elevM: -2571.8 },
  { id: 'T3', label: 'Máaz Formation', lat: 18.4619, lng: 77.4361, elevM: -2555.2 },
  { id: 'T4', label: 'Delta Front', lat: 18.4827, lng: 77.3686, elevM: -2421.1 },
  { id: 'T5', label: 'Upper Delta Fan', lat: 18.4954, lng: 77.3466, elevM: -2398.5 },
  { id: 'T6', label: 'Neretva Inflow', lat: 18.4961, lng: 77.3038, elevM: -2362.8 },
  { id: 'T7', label: 'Bright Angel', lat: 18.4974, lng: 77.3051, elevM: -2354.5 },
  { id: 'T8', label: 'Margin Carbonates', lat: 18.4606, lng: 77.2647, elevM: -1820.0 },
  { id: 'T9', label: 'Western Rim Uplands', lat: 18.422, lng: 77.2207, elevM: -1973.6 },
];

export const PROJECT_ARCHIVE = [
  {
    id: 'magic-gamma',
    title: 'MAGIC Gamma Telescope Analysis',
    domain: 'High-Energy Astrophysics',
    status: 'Study',
    summary:
      'Data analysis and classification study distinguishing gamma-ray events from background hadron showers in imaging atmospheric Cherenkov telescope observations.',
    tags: ['Python', 'NumPy', 'Pandas', 'Applied ML'],
    repoUrl: null,
  },
  {
    id: 'liss-iv-sar',
    title: 'LISS-IV + SAR',
    domain: 'Remote Sensing · Featured Above',
    status: 'Shared Earth',
    summary:
      'Now integrated directly into the shared Earth experience above as Sequence 02 with an interactive optical-versus-radar comparison.',
    tags: ['Remote Sensing', 'Earth Observation'],
    repoUrl: null,
    sectionHref: '#liss-iv-sar',
  },
  {
    id: 'nhaa',
    title: 'NHAA',
    domain: 'Software Engineering',
    status: 'Archived',
    summary:
      'Archived engineering build. Add full scope description and repository link directly in src/data/portfolioData.js.',
    tags: ['Archive'],
    repoUrl: null,
    isPlaceholder: true,
  },
  {
    id: 'study-buddies',
    title: 'Study Buddies',
    domain: 'Web Application',
    status: 'Archived',
    summary:
      'Collaborative learning web project. Add feature notes and repository link directly in src/data/portfolioData.js.',
    tags: ['React', 'Archive'],
    repoUrl: null,
    isPlaceholder: true,
  },
];

export const RD_LAB = [
  {
    id: 'project-grey',
    title: 'Project GREY',
    stage: 'Experiment',
    summary:
      'Ongoing experimental track under active iteration — placeholder scope awaiting updated research notes in portfolioData.js.',
    horizon: 'Active Exploration',
    isPlaceholder: true,
  },
  {
    id: 'jarvis-ultron',
    title: 'JARVIS / ULTRON',
    stage: 'Prototype',
    summary:
      'Personal lab experiments exploring local LLM workflows (Ollama), tool orchestration, and voice- or terminal-first assistant interfaces.',
    horizon: 'Local AI Systems',
    isPlaceholder: false,
  },
  {
    id: 'cyberdeck',
    title: 'Cyberdeck',
    stage: 'Hardware Plan',
    summary:
      'Portable field-computing concept combining compact hardware, rugged ergonomics, and offline-capable tooling for tinkering and scientific computing.',
    horizon: 'Concept & Planning',
    isPlaceholder: false,
  },
  {
    id: 'cubesat-research',
    title: 'CubeSat Research',
    stage: 'Research Plan',
    summary:
      'Self-directed study of small-satellite architecture, orbital constraints, onboard computing, and telemetry fundamentals. No flight hardware built.',
    horizon: 'Long-Term Study',
    isPlaceholder: false,
  },
];

export const SKILL_GROUPS = [
  {
    category: 'Programming & Computing',
    items: ['Python', 'C', 'NumPy', 'Pandas'],
  },
  {
    category: 'AI & Interfaces',
    items: ['Applied ML', 'React', 'Ollama'],
  },
  {
    category: 'Workflows & Tooling',
    items: ['Git', 'Docker'],
  },
];

export const ASSET_ATTRIBUTIONS = [
  {
    asset: 'Jezero Crater 3D Elevation Mesh',
    source: 'NASA MGS MOLA 128ppd MEGDR (MEGT44N000HB.IMG · PDS3 MGS-M-MOLA-5-MEGDR-L3-V1.0), decoded locally from 18°–19°N, 77°–78°E.',
  },
  {
    asset: 'Jezero Delta Orbital Plate',
    source: 'Project asset from the Martian Expedition Intelligence repository.',
  },
  {
    asset: 'Earth, Mars, Jupiter, Saturn, Rings & Milky Way Maps',
    source: 'Solar System Scope 2K equirectangular textures (CC BY 4.0, derived from NASA planetary imagery).',
  },
  {
    asset: 'Observation Satellite, Cyclone Overlay & Kepler Star',
    source: 'Self-contained procedural WebGL geometry, GLSL shaders, and canvas textures (cyclonic storm is strictly illustrative).',
  },
];
