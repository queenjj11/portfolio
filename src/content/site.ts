/**
 * ─────────────────────────────────────────────────────────────
 *  EVERYTHING PERSONAL ON THE SITE LIVES IN THIS FILE.
 *
 *  Anything wrapped in todo("…") is a placeholder. On the site it
 *  shows as a dashed "unexposed" slot. Replace the whole call with
 *  a plain string to fill it in:
 *
 *     degree: todo("Your degree"),   →   degree: "BSc Computer Science",
 *
 *  Run `npm run content:check` to list what is still missing.
 * ─────────────────────────────────────────────────────────────
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars -- kept so a placeholder can be added at any time
import { todo, type Text } from "@/lib/todo";

/* ── Links ─────────────────────────────────────────────────── */

export const links = {
  email: "jiajadhav132@gmail.com",
  /** Username only, e.g. "octocat". Turns on the live GitHub section. */
  githubUsername: "queenjj11",
  /** Full URL, e.g. "https://www.linkedin.com/in/your-handle" */
  linkedin: "https://www.linkedin.com/in/jia-jadhav-845ab0327",
  /**
   * Leave empty to serve the PDF and Word résumés generated from this file.
   * To use your own, put it in /public and set e.g. "/jia-jadhav.pdf".
   */
  resumeFile: "",
};

/* ── You ───────────────────────────────────────────────────── */

export const person = {
  name: "Jia Jadhav",
  firstName: "Jia",
  lastName: "Jadhav",
  role: "AI engineering student",
  /** The start page: one sentence on what you do, and one on where you are now. */
  pitch: "I build AI agents, deep learning systems and the backends they run on.",
  now: "Studying AI engineering at NMIMS MPSTME, Mumbai. Looking for an AI agent research or AI/ML internship.",
  /**
   * Your headshot, in /public. Square, at least 1200 px, with the background removed
   * (a PNG or WebP with transparency), so the river can run behind you.
   */
  photo: "/jia.webp",
  /**
   * Where your face is in the picture, so the skeleton lines up with it. All from 0 to 1:
   * `x` and `y` are the middle of the head from the top left, just above the eyes. `height` is chin to crown,
   * not counting hair. `tilt` is how many degrees the head leans, positive towards the left of the picture.
   */
  face: { x: 0.522, y: 0.35, height: 0.558, tilt: 5.5 },
  location: "Mumbai, India" as Text,
  availability: "a research internship in AI agent development, or an AI/ML internship with a software development focus" as Text,
  metaDescription:
    "Portfolio of Jia Jadhav, AI engineering student at NMIMS MPSTME, Mumbai. Step into the darkroom: AI projects, hackathons, skills and résumé.",
};

export const about = {
  /** Each paragraph develops word by word as it is scrolled. */
  statement: "I’m Jia. I’m a developer, which in a darkroom means the thing that turns a blank sheet into a picture.",
  bio: "I study Artificial Intelligence engineering at NMIMS MPSTME in Mumbai. I build AI systems, and in most of my projects I work on the backend, usually in FastAPI. They span LLM agents, multimodal deep learning, computer vision and reinforcement learning. Most recently I co-authored a paper on matching images of the Moon, accepted at ICAAIC 2027." as Text,
  /** The hidden note beside the bio. It only shows where the white light falls. */
  hiddenNote: "I entered four hackathons in four months. One of them became a research paper about the Moon.",
  /** Shown as a test strip, from the shortest exposure to the longest. */
  interests: [
    { title: "Agents that act", note: "BREAKFIT reads a timetable, understands plain language and reaches Swiggy through MCP." },
    { title: "AI you can see into", note: "NeuralCanvas lets you orbit a neural network while it makes a prediction." },
    { title: "Accessible tech", note: "SignLingo turns fingerspelled letters into text and speech." },
    { title: "Safety shields", note: "Jyotiveda and the parking agent both have a check that can overrule the AI." },
    { title: "Space", note: "TriNetra matches images of the Moon. Cosmic Event Investigator looks for the odd ones out in the night sky." },
  ] as { title: Text; note: Text }[],
};

/* ── Projects ──────────────────────────────────────────────── */

export type Project = {
  title: Text;
  /** The pitch, in a few words. */
  hook: Text;
  year: Text;
  description: Text;
  /** What you personally did. Recruiters look for this. */
  role: Text;
  tech: Text[];
  github: string;
  /** Leave out if there is no public demo. */
  demo?: string;
  /** Résumé bullets. Projects without any are left off the résumé (hackathon entries have their own). */
  bullets?: string[];
  /** Optional picture in /public/projects, 3:2. Without one, a photogram is drawn. */
  image?: string;
};

/** Every claim below was checked against the code in its repository. */
export const projects: Project[] = [
  {
    title: "Cosmic Event Investigator",
    hook: "Multimodal AI for the night sky",
    year: "2026",
    description:
      "Multimodal deep learning that hunts for anomalies in the night sky. It fuses telescope images with Transformer-encoded light curves, grounds each hypothesis in the literature with RAG, then picks the next observation to make.",
    role: "Sole author: the models, the RAG pipeline, the API and the 3D workstation, with 147 automated tests.",
    tech: ["PyTorch", "RAG", "FastAPI", "Next.js", "React Three Fiber"],
    github: "https://github.com/queenjj11/AI-Cosmic-Event-Investigator",
    bullets: [
      "Built a multimodal deep learning system that fuses telescope images with Transformer-encoded light curves to flag unusual events in the night sky.",
      "Grounded its hypotheses in research papers with a RAG pipeline, served through FastAPI and a 3D Next.js workstation, with 147 automated tests.",
    ],
    image: "/projects/cosmic-event-investigator.jpg",
  },
  {
    title: "BREAKFIT",
    hook: "An LLM concierge, built on MCP",
    year: "2026",
    description:
      "An LLM-powered food concierge for the gap between lectures. Gemini turns plain language into structured intent, MCP connects it to live Swiggy data, and an explainable engine ranks what you can finish before class.",
    role: "Built the backend, from the Gemini and MCP integrations to the scoring engine, for Swiggy’s Food for Thought 2.0.",
    tech: ["Next.js", "TypeScript", "Gemini", "MCP", "OAuth 2.1"],
    github: "https://github.com/queenjj11/BREAKFIT",
    demo: "https://youtu.be/jkDKCxbhH_k",
    image: "/projects/breakfit.jpg",
  },
  {
    title: "NeuralCanvas",
    hook: "Explainable AI in real-time 3D",
    year: "2026",
    description:
      "Explainable AI you can orbit. Every neuron, weight and activation comes from live inference on a trained neural network, so you watch a prediction travel through the model instead of trusting a black box.",
    role: "Sole author: model training, the inference API, the WebGL front end and the CI pipeline.",
    tech: ["React Three Fiber", "Next.js", "FastAPI", "scikit-learn", "Playwright"],
    github: "https://github.com/queenjj11/NeuralCanvas",
    bullets: [
      "Built a real-time 3D view of a neural network, with every neuron, weight and activation from live inference.",
      "Trained the models, wrote the FastAPI inference service, and set up CI with 52 automated tests.",
    ],
    image: "/projects/neuralcanvas.jpg",
  },
  {
    title: "Jyotiveda",
    hook: "Climate-tech AI with guardrails",
    year: "2026",
    description:
      "Predictive AI for solar-heavy power grids. Probabilistic forecasts feed a risk-aware optimiser, and a safety shield checks every action. In its digital-twin simulation, critical outages fell from 465 home-hours to zero.",
    role: "Worked on the FastAPI backend, in a team of three, for Schneider Electric’s Yuva Yodha hackathon.",
    tech: ["Python", "FastAPI", "LightGBM", "CVXPY", "React"],
    github: "https://github.com/queenjj11/jyotiveda",
    demo: "https://youtu.be/kHUQfLQeH6Y",
    image: "/projects/jyotiveda.jpg",
  },
  {
    title: "Autonomous Parking",
    hook: "Deep RL with a safety shield",
    year: "2026",
    description:
      "A deep reinforcement learning agent that teaches itself to park, with a safety shield that can overrule it. Across 500 unseen simulations the shielded agent never collided, and it parked fully inside the lines in 54% of them.",
    role: "Team project. I worked on the agent’s observations, training and the evaluation audit.",
    tech: ["PyTorch", "Stable-Baselines3", "PPO", "Gymnasium", "Fuzzy logic"],
    github: "https://github.com/queenjj11/autonomous_parking",
    bullets: [
      "Improved the agent’s observations and training, and audited its evaluation, in a team project.",
      "Tested on 500 unseen simulations: the shielded agent had no collisions and parked fully inside the lines in 54%.",
    ],
    image: "/projects/autonomous-parking.jpg",
  },
  {
    title: "SignLingo",
    hook: "Computer vision for accessibility",
    year: "2026",
    description:
      "Real-time computer vision that turns fingerspelling into text and speech, straight from a webcam. MediaPipe tracks 21 landmarks per hand, and one multilingual model reads American, British and Indian Sign Language letters.",
    role: "Sole author: the data pipeline, model training, sentence builder and browser app.",
    tech: ["Python", "MediaPipe", "scikit-learn", "Streamlit", "WebRTC"],
    github: "https://github.com/queenjj11/SignLingo",
    bullets: [
      "Built a webcam app that turns American, British and Indian Sign Language letters into text and speech.",
      "Extracted 21 landmarks per hand with MediaPipe and trained one multilingual classifier on them.",
    ],
    image: "/projects/signlingo.jpg",
  },
];

/* ── Start page: pick a skill, see the project behind it ───── */

/* ── Hackathons ────────────────────────────────────────────── */

export type Hackathon = {
  event: string;
  organiser: string;
  date: string;
  project: string;
  /** What actually happened. Say "entered" unless there was a placing, and name the round. */
  result: string;
  /** Marks a real placing. */
  placed?: boolean;
  problem: string;
  solution: string;
  team: string;
  tech: string[];
  /** 16:9, in /public/hackathons. */
  image: string;
  alt: string;
  caption?: string;
  github: string;
  /** YouTube id and running time. The player only loads when someone presses play. */
  video?: { id: string; length: string };
  /** Résumé bullets. */
  bullets: string[];
};

/** Checked against each repository, its video, and the numbers in its own reports. */
export const hackathons: Hackathon[] = [
  {
    event: "Smart India Hackathon 2026",
    organiser: "Government of India",
    date: "Sep 2026",
    project: "TriNetra",
    result: "Ranked 1st in our branch in MPSTME’s internal selection round. This is the college round, not the national final.",
    placed: true,
    problem:
      "Chandrayaan-2’s cameras see the Moon at very different scales, from about 0.3 to 80 metres per pixel, and under changing light. The challenge, problem statement 26166, is to match the same terrain across them.",
    solution:
      "A deep learning pipeline with its own ResNet-18 encoder for each sensor. Contrastive learning maps all three into one shared space, then RANSAC works out how the images line up. It registered 82.25% of 2,000 cases in a controlled synthetic benchmark.",
    team: "I worked on the literature research, in a team of six called AquaIcons. The video opens with all of us. The paper on it, which I co-authored, is accepted at ICAAIC 2027.",
    tech: ["PyTorch", "ResNet-18", "Contrastive learning", "RANSAC", "Chandrayaan-2 data"],
    image: "/hackathons/trinetra.jpg",
    alt: "Two views of the same cratered ground, one sharp and one coarse, with lines joining matching craters and a few false matches in red",
    caption: "Illustration of the matching task",
    github: "https://github.com/sehersiddiqui/SIH-26166-ISRO-Chandrayaan-DL-Model",
    video: { id: "fNA74jkjyA0", length: "3:57" },
    bullets: [
      "Ranked 1st in the branch in MPSTME’s internal selection round (college level), in a team of six.",
      "Researched the literature on matching lunar terrain across three Chandrayaan-2 sensors of very different scale.",
      "The team’s PyTorch pipeline (ResNet-18, contrastive learning, RANSAC) registered 82.25% of 2,000 cases in a controlled synthetic benchmark.",
    ],
  },
  {
    event: "Yuva Yodha Energy Tech Hackathon",
    organiser: "Schneider Electric",
    date: "Oct 2026",
    project: "Jyotiveda",
    result: "Entered with a working prototype, in the grid reliability track.",
    problem:
      "When solar output drops without warning, a neighbourhood grid can run short. The blunt fix is to cut the power to everyone, including homes that depend on it to stay safe.",
    solution:
      "A reliability system that forecasts demand and shortages with their uncertainty, plans with a risk-aware optimiser, and passes every action through a safety shield and a human operator. In its digital-twin simulation, critical outages fell from 465 home-hours to zero.",
    team: "I worked on the FastAPI backend, in a team of three.",
    tech: ["Python", "FastAPI", "LightGBM", "CVXPY", "React"],
    image: "/hackathons/jyotiveda.jpg",
    alt: "The Jyotiveda dashboard, showing a day of forecast demand with its uncertainty range and the expected shortage",
    github: "https://github.com/queenjj11/jyotiveda",
    video: { id: "kHUQfLQeH6Y", length: "5:43" },
    bullets: [
      "Co-developed the FastAPI backend, in a team of three, for a grid reliability system that forecasts demand with LightGBM, plans under risk with CVXPY and checks every action with a safety shield.",
      "In digital-twin simulation, the system cut critical outages from 465 home-hours to zero and raised lifeline power from 42.6% to 100% availability.",
    ],
  },
  {
    event: "Food for Thought 2.0",
    organiser: "Swiggy",
    date: "Dec 2026",
    project: "BREAKFIT",
    result: "Entered with a working prototype.",
    problem:
      "College breaks are short and queues are unpredictable, and no food app knows when your next class starts.",
    solution:
      "A food concierge that reads your timetable, works out how long you really have, and ranks what you can finish before class. Gemini understands plain-language requests, MCP connects it to Swiggy, and every score is explained.",
    team: "I built the backend: the API routes, the Gemini and Swiggy MCP integrations, and the scoring engine.",
    tech: ["Next.js", "TypeScript", "Gemini", "MCP", "OAuth 2.1"],
    image: "/hackathons/breakfit.jpg",
    alt: "BREAKFIT suggesting vada pav: 40 rupees, about 19 minutes including the walk, with 11 minutes to spare",
    github: "https://github.com/queenjj11/BREAKFIT",
    video: { id: "jkDKCxbhH_k", length: "2:31" },
    bullets: [
      "Built the backend of a timetable-aware food concierge that understands plain-language requests with Gemini and connects to Swiggy through MCP and OAuth 2.1.",
      "Designed an explainable engine that ranks meals by time, budget and diet, covered by 126 automated tests.",
    ],
  },
  {
    event: "Seva First Innovation Challenge 2026",
    organiser: "Government of India",
    date: "Oct 2026",
    project: "Nirikshan",
    result: "Entered with a working prototype.",
    problem:
      "Mumbai’s ageing buildings are inspected only every so often. Between visits, damage can grow unnoticed, and engineers have no easy way to tell which building to look at first.",
    solution:
      "Repeat phone photos of the same wall are lined up with ORB, RANSAC and a homography, so real change can be told apart from a moved camera or different light. Each case gets a priority score that explains itself, and an engineer makes every decision.",
    team: "I worked on the FastAPI backend, the data integrations through its APIs, and how the tool would be used in the real world, as part of Team Stark Forge.",
    tech: ["Python", "OpenCV", "FastAPI", "NumPy", "SQLite"],
    image: "/hackathons/nirikshan.jpg",
    alt: "The Nirikshan home page, with the headline Track visible change, prioritise inspection, over a Mumbai skyline",
    github: "https://github.com/queenjj11/NIRIKSHAN",
    video: { id: "C7N5sOk9eZY", length: "4:56" },
    bullets: [
      "Co-developed the FastAPI backend, in Team Stark Forge, for a tool that compares repeat photos of ageing buildings and tells engineers which to inspect first.",
      "Integrated phone photos, location and building records through its APIs, and worked on how inspectors would use it in the real world.",
    ],
  },
];

/* ── Skills: each group is one ring of the lens ────────────── */

export type SkillGroup = { name: string; skills: Text[] };

/** Each one is used in a repository or listed on LinkedIn. */
export const skillGroups: SkillGroup[] = [
  { name: "Languages", skills: ["Python", "TypeScript", "JavaScript", "SQL", "C++"] },
  { name: "AI", skills: ["PyTorch", "scikit-learn", "LightGBM", "Stable-Baselines3", "OpenCV", "MediaPipe", "RAG"] },
  { name: "Web", skills: ["React", "Next.js", "Three.js", "Tailwind CSS", "Streamlit"] },
  { name: "Backend", skills: ["FastAPI", "REST APIs", "MCP", "Gemini API", "Vertex AI", "SQLite"] },
  { name: "Tools", skills: ["Git", "GitHub Actions", "Playwright", "Claude Code", "JetBrains AI Assistant"] },
];

/* ── Achievements: strips of four or five on one contact sheet ─────── */

export type Achievement = {
  title: Text;
  issuer: Text;
  year: Text;
  /** Link to the certificate or announcement. */
  url?: string;
  /** Circles the frame in grease pencil. Use it for your best one or two. */
  pick?: boolean;
};

export const achievements: { strip: string; items: Achievement[] }[] = [
  {
    strip: "Recognition",
    items: [
      { title: "1st in our branch, SIH internal round", issuer: "NMIMS MPSTME", year: "2026", url: "https://github.com/sehersiddiqui/SIH-26166-ISRO-Chandrayaan-DL-Model", pick: true },
      { title: "Paper accepted: TriNetra, lunar image matching", issuer: "ICAAIC 2027, co-author", year: "2026", pick: true },
      { title: "Human factors and usability, VR triage simulator", issuer: "Defended before an industry jury", year: "2026" },
      { title: "VR project spotlight", issuer: "NMIMS IUCEE Student Chapter", year: "2026" },
    ],
  },
  {
    strip: "Education and certificates",
    items: [
      { title: "B.Tech in Artificial Intelligence", issuer: "NMIMS MPSTME", year: "2024 to 2028" },
      { title: "School diploma, Student Council", issuer: "Thakur Public School", year: "2022" },
      { title: "AI-Assisted Programming, 99.95%", issuer: "JetBrains", year: "2026" },
      { title: "Construct Stock Market Indices", issuer: "Coursera", year: "2026" },
      { title: "Cyber Cypher 5.0, 18-hour hackathon", issuer: "Participant, Taqneeq 18.0", year: "2026", url: "/certificates/cyber-cypher-5.webp" },
    ],
  },
];

/* ── Experience (mirror your LinkedIn) ─────────────────────── */

export type Role = { title: Text; company: Text; dates: Text; summary: Text };

/** Shown in hidden ink beside the Experience heading: one line on leading, one on teamwork. */
export const experienceNote = [
  "I lead by setting a strategy and managing it.",
  "I team up on backend, research and usability.",
];

export const experience: Role[] = [
  {
    title: "Head of Marketing",
    company: "IEEE Computer Society",
    dates: "Aug to Dec 2025",
    summary: "Led the society’s marketing strategy and management in Mumbai.",
  },
  {
    title: "Student Volunteer",
    company: "5RCYCLE",
    dates: "May to Jul 2025",
    summary: "Collected waste and helped get it recycled.",
  },
  {
    title: "Event Executive",
    company: "Taqneeq",
    dates: "Dec 2024 to Mar 2025",
    summary: "Built tech games for the event.",
  },
  {
    title: "Marketing Executive",
    company: "Analytika, the data science club",
    dates: "Aug 2024 to Mar 2025",
    summary: "Marketed the club and brought in company deals for the committee.",
  },
];

/* ── Only on the résumé ────────────────────────────────────── */

export const resume = {
  headline: "Artificial Intelligence Engineering Student",
  summary:
    "AI engineering student who builds AI systems and the backends that serve them, mostly in FastAPI. Projects span LLM agents, multimodal deep learning, computer vision and reinforcement learning. Co-author of an accepted conference paper on lunar image matching, from the project that ranked 1st in its branch in MPSTME’s Smart India Hackathon round. Seeking a research internship in AI agents, or an AI/ML software internship.",
  education: [
    { title: "B.Tech in Artificial Intelligence", place: "NMIMS, Mumbai", date: "Jul 2024 to Jul 2028", note: "Mukesh Patel School of Technology Management & Engineering (MPSTME)" },
  ],
  publication: {
    title: "TriNetra: A Multimodal Adaptive Deep Learning Framework for Illumination- and Scale-Robust Lunar Image Correspondence",
    status: "Co-author. Accepted for oral presentation and publication, 5th International Conference on Applied Artificial Intelligence and Computing (ICAAIC 2027), 1 to 3 Feb 2027.",
  },
  /** Course work worth a line that has no public code to link. */
  extraProject: {
    title: "VR Disaster Response and START Triage Simulation",
    tech: ["Unity 6", "OpenXR", "Hand tracking"],
    date: "2026",
    bullets: [
      "Human Factors and Usability Engineer in a team of four, on a 15-week project that trains fire, earthquake, flood and triage response in VR.",
      "Set up the usability (SUS) and mental workload (NASA-TLX) surveys, and defended the simulator before an industry jury.",
    ],
  },
  certificates: [
    "AI-Assisted Programming, JetBrains, Oct 2026 (grade 99.95%, ID KR3DPPF4M17O)",
    "Construct Stock Market Indices, Coursera, Aug 2026 (ID XJTKMKQ392Y9)",
    "Cyber Cypher 5.0, participation, 18-hour hackathon at Taqneeq 18.0, NMIMS MPSTME, 31 Jan to 1 Feb 2026",
  ],
};

/* ── Sections, in page order ───────────────────────────────── */

export const nav = [
  { id: "about", label: "About" },
  { id: "projects", label: "Projects" },
  { id: "skills", label: "Skills" },
  { id: "hackathons", label: "Hackathons" },
  { id: "achievements", label: "Achievements" },
  { id: "experience", label: "Experience" },
  { id: "github", label: "GitHub" },
  { id: "resume", label: "Résumé" },
  { id: "contact", label: "Contact" },
] as const;

/** The site's real address. Vercel fills in its own; set NEXT_PUBLIC_SITE_URL to use another. */
const onVercel = process.env.NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL;
export const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? (onVercel ? `https://${onVercel}` : "http://localhost:3000");
