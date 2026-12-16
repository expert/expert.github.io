export type Track = "games" | "fullstack"

type Points = Partial<Record<Track | "all", string[]>>

type Skill = {
  name: string
  since: number
  until?: number
}

const THIS_YEAR = new Date().getFullYear()

export const yearsOf = ({ since, until }: Skill) => Math.max(1, (until ?? THIS_YEAR) - since)

const skillGroups = [
  {
    title: "Games & real-time 3D",
    skills: [
      { name: "Three.js / WebGL", since: 2020 },
      { name: "GLSL shaders", since: 2023 },
      { name: "Babylon.js", since: 2023, until: 2024 },
      { name: "PixiJS", since: 2025 },
      { name: "WebXR / A-Frame", since: 2020, until: 2022 },
      { name: "Rust + Bevy", since: 2025 },
    ],
  },
  {
    title: "Technical art",
    skills: [
      { name: "Blender", since: 2020 },
      { name: "Photoshop", since: 2010 },
      { name: "Figma", since: 2018 },
      { name: "Asset pipelines", since: 2024 },
    ],
  },
  {
    title: "Code",
    skills: [
      { name: "JavaScript", since: 2010 },
      { name: "TypeScript", since: 2018 },
      { name: "React / Next.js", since: 2024 },
      { name: "React Native", since: 2024, until: 2025 },
      { name: "Vue / Nuxt", since: 2017, until: 2024 },
      { name: "Node.js", since: 2017 },
      { name: "HTML / CSS", since: 2010 },
    ],
  },
  {
    title: "Back end & cloud",
    skills: [
      { name: "Python / FastAPI", since: 2025 },
      { name: "Microservices", since: 2024 },
      { name: "REST APIs", since: 2016 },
      { name: "AWS (Cognito, S3, Beanstalk, IAM)", since: 2024, until: 2025 },
      { name: "Stripe", since: 2024 },
      { name: "PostgreSQL / MySQL", since: 2016 },
      { name: "Docker", since: 2018 },
    ],
  },
  {
    title: "AI in the workflow",
    skills: [
      { name: "Claude Code", since: 2025 },
      { name: "ChatGPT", since: 2023 },
      { name: "Tripo AI (3D)", since: 2025 },
    ],
  },
] satisfies { title: string; skills: Skill[] }[]

export const DATA = {
  name: "Alexei Cernobai",
  initials: "AC",
  url: "https://expert.github.io",
  location: "Chișinău, Moldova",
  description:
    "I build games and interactive 3D for the web. 15+ years of web development, from websites and CRMs to an AI product, and now my own HTML5 games under CodeFantasy Games.",
  summary:
    "Game developer, technical artist and full-stack engineer. I take a product from the first idea to the release: gameplay and 3D that run fast on a phone, the interface around them, and the back end and cloud behind it.",
  avatarUrl: "/assets/images/photo.jpg",
  skillGroups,
  skills: skillGroups.flatMap(group => group.skills.map(skill => skill.name)),
  languages: [
    { name: "Romanian", level: "native" },
    { name: "Russian", level: "native" },
    { name: "English", level: "B1, daily at work" },
    { name: "Ukrainian", level: "intermediate" },
  ],
  cv: {
    games: {
      title: "Game Developer & Technical Artist",
      stack: "HTML5 games · Three.js · TypeScript · Blender",
      summary:
        "I make HTML5 games and interactive 3D for the web, from the first idea to a build ready for game portals. Under CodeFantasy Games I designed, built and shipped Safari Rally and Final Space on my own: gameplay, UI, levels, the Blender-to-web asset pipeline, phone performance and builds for Poki and CrazyGames. Before games I spent 15 years in front-end and full-stack work, including WebXR experiences and an AI product. AI tools are part of my daily production, from code to assets.",
      lead: "CodeFantasy Games",
      projects: ["Safari Rally", "Final Space", "Creative Factory", "Emerging Markets"],
      skills: ["Games & real-time 3D", "Technical art", "Code", "AI in the workflow"],
    },
    fullstack: {
      title: "Senior Full-Stack Developer",
      stack: "React / Next.js · TypeScript · Node.js · AWS",
      summary:
        "Full-stack developer with 15 years of building web products: marketplace themes, portals, a CRM, the front end of an AI analytics product with payments and AWS, and React Native apps. React and Next.js today, Vue and Nuxt before that. My edge is interactive 3D: Three.js and WebGL, which I also use to make my own browser games.",
      lead: "7code",
      projects: ["WholeSum", "Melsonic", "TravelBusinessClass CRM", "Ferienchecker.at", "Wealty"],
      skills: ["Code", "Back end & cloud", "Games & real-time 3D", "AI in the workflow"],
    },
  },
  contact: {
    email: "alexei.cernobai@gmail.com",
    tel: "+373 79 226 130",
    social: {
      email: {
        name: "Email",
        url: "mailto:alexei.cernobai@gmail.com",
      },
      LinkedIn: {
        name: "LinkedIn",
        url: "https://www.linkedin.com/in/alexei-cernobai/",
      },
      Games: {
        name: "CodeFantasy Games",
        url: "https://codefantasy.games/",
      },
      GitHub: {
        name: "GitHub",
        url: "https://github.com/expert",
      },
      Portfolio: {
        name: "Portfolio",
        url: "https://expert.github.io/",
      },
      Upwork: {
        name: "Upwork",
        url: "https://www.upwork.com/freelancers/~01e0744dacdd205429",
      },
    },
  },
  section: {
    about: {
      title: "About",
      headline: "Hi, I'm Alexei Cernobai",
      shortTitle: "About",
      paragraphs: [
        "I make **games and interactive 3D for the web** and take them all the way to release. Under **CodeFantasy Games** I built **Safari Rally** and **Final Space** on my own: gameplay, levels, models from Blender, and builds for Poki and CrazyGames that load fast on a phone.",
        "Before games I spent **15 years in web development**. Themes for ThemeForest, an events portal with payments, a CRM for travel agents, **WebXR worlds** for Bully Entertainment and the front end of an **AI product on AWS**.",
        "AI agents write a lot of my code now. My job is to **plan the work**, set the checks, and then **review and play-test** what comes back. For my games I wrote a dev panel that lets me tune any value while the game runs.",
      ],
    },
    education: {
      title: "Education",
      headline: "IT Engineer degree",
      shortTitle: "Education",
    },
    work: {
      title: "Experience",
      headline: "15+ years of web, 3D and games",
      shortTitle: "Experience",
    },
    projects: {
      title: "Projects",
      headline: "Games and products I built",
      shortTitle: "Projects",
    },
    contact: {
      title: "Contact",
      headline: "Get in touch",
      shortTitle: "Contact",
    },
  },

  work: [
    {
      company: "CodeFantasy Games",
      href: "https://codefantasy.games/",
      badges: ["TypeScript", "Three.js", "Blender", "PixiJS"],
      location: "Remote",
      title: "Founder & Game Developer",
      logoUrl: "/assets/images/codefantasy.svg",
      start: "2023",
      end: null,
      description:
        "My own label of HTML5 games for phone and desktop. I make every game end to end, from the idea to builds for Poki and CrazyGames.",
      points: {
        all: [
          "Safari Rally: rally racing across a safari island with a co-driver, missions between races, a garage and car upgrades.",
          "Final Space: a first-person shooter on a zombie space base with gun customisation and a boss on every level.",
        ],
        games: [
          "Built a Blender-to-web asset pipeline: a shared props library, generated levels, automatic level checks, meshopt and WebP compression for small first loads.",
          "Built a shared dev panel for my games: live tuning of every value, a test bot and playtest reports.",
          "Run AI coding agents in production: I write the spec, set the checks, then review and play-test the result.",
        ],
        fullstack: [
          "Shipped games with analytics and portal SDKs, tested on phones first.",
        ],
      } as Points,
    },
    {
      company: "7code",
      href: "https://7code.ro/",
      badges: ["React", "Next.js", "TypeScript", "AWS", "Stripe"],
      location: "Remote",
      title: "React Developer",
      logoUrl: "/assets/images/7code.svg",
      start: "2024",
      end: "2025",
      description:
        "React and Next.js products for international clients: the front end of WholeSum, an AI product that analyses open-ended survey answers, and Melsonic, a music practice app.",
      points: {
        all: [
          "WholeSum: built the front end of an AI product that finds themes, sentiment and confidence scores in open-ended survey answers.",
        ],
        fullstack: [
          "Upload and validation of Excel and CSV files, analysis views and a dashboard with charts.",
          "Stripe subscriptions and checkout, sign-in with AWS Cognito, file uploads to S3, deploys to Elastic Beanstalk, IAM roles; parts of the FastAPI API and its migrations.",
          "Worked on the services behind it: the web API and a separate analysis service in Docker, built for AWS Lambda.",
          "Melsonic: a music practice web app with recording, a synced metronome and sheet music.",
          "Worked on React Native apps alongside the web products.",
        ],
        games: [
          "Melsonic: recording, a metronome synced to the sheet music and audio timing in the browser.",
        ],
      } as Points,
    },
    {
      company: "TravelBusinessClass",
      href: "https://travelbusinessclass.com/",
      badges: ["Vue 3", "Nuxt 3", "TypeScript", "Tailwind CSS"],
      location: "Chișinău",
      title: "Senior Front-end Developer",
      logoUrl: "/assets/images/tbc.jpg",
      start: "2022",
      end: "2023",
      description:
        "Built a back-office CRM for leads and travel agents, with live updates over WebSocket.",
      points: {
        all: ["Built a back-office CRM for leads and travel agents with Vue 3, Nuxt 3 and live updates over WebSocket."],
      } as Points,
    },
    {
      company: "Bully Entertainment",
      href: "https://bullyentertainment.com/",
      badges: ["Three.js", "WebXR", "A-Frame", "Blender"],
      location: "Chișinău",
      title: "Three.js Creative Developer",
      logoUrl: "/assets/images/bully-logo.svg",
      start: "2020",
      end: "2022",
      description:
        "WebXR and Three.js experiences for browsers and phones, among them Creative Factory.",
      points: {
        all: ["Built WebXR and Three.js experiences for browsers and phones, among them Creative Factory (8th Wall, A-Frame)."],
        games: ["Prepared and optimised 3D models in Blender for real-time use on the web."],
      } as Points,
    },
    {
      company: "Codefactory47",
      href: "https://themeforest.net/user/codefactory47",
      badges: ["UI/UX", "WordPress", "Themes"],
      location: "Chișinău",
      title: "Co-Founder",
      logoUrl: "/assets/images/codefactory47-logo.jpg",
      start: "2016",
      end: "2020",
      description:
        "Premium website themes sold on ThemeForest, among them Realtyspace: design, front end and customer support.",
      points: {
        all: ["Designed and built premium website themes sold on ThemeForest, among them Realtyspace, used by 5,000+ customers."],
      } as Points,
    },
    {
      company: "Est Computers",
      href: "https://estcomputer.com/",
      badges: ["Ext.js", "Java"],
      location: "Chișinău",
      title: "Ext.js Developer",
      logoUrl: "/assets/images/estcomputers.png",
      start: "2015",
      end: "2016",
      description: "UI for a medical services application with an international team.",
      points: {
        all: ["UI for a medical services application with an international team."],
      } as Points,
    },
    {
      company: "Think Software",
      href: "https://thinksoftware.co.uk/",
      badges: ["HTML", "CSS", "JavaScript"],
      location: "Chișinău / Iceland",
      title: "Front-end Developer",
      logoUrl: "/assets/images/think-software-logo-black.svg",
      start: "2010",
      end: "2015",
      description: "Real-estate websites: designs from Photoshop to HTML, MODX and WordPress.",
      points: {
        all: ["Real-estate websites: designs from Photoshop to HTML, MODX and WordPress."],
      } as Points,
    },
  ],
  education: [
    {
      school: "Academy of Economic Studies of Moldova",
      href: "https://ase.md/",
      degree: "IT Engineer · Economic Cybernetics, Statistics and Informatics",
      logoUrl: "/assets/images/logo-asem.png",
      start: "2007",
      end: "2011",
    },
  ],
  projects: [
    {
      title: "Safari Rally",
      href: "https://codefantasy.games/play/safari/",
      dates: "2026",
      active: true,
      description:
        "Rally racing across a safari island against rival crews, with a co-driver who calls every bend. Missions between races, prize money, a garage and car upgrades. Made alone, from the idea to the portal build.",
      technologies: ["TypeScript", "Three.js", "Blender", "Poki", "CrazyGames"],
      links: [{ type: "Play", href: "https://codefantasy.games/play/safari/" }],
      image: "",
      media: "/assets/videos/safari-rally.mp4",
    },
    {
      title: "Final Space",
      href: "https://poki.com/en/g/final-space",
      dates: "2026",
      active: true,
      description:
        "A goofy first-person shooter on a space base full of zombies. Clear it room by room, collect sci-fi guns, customise them at the gun bench and beat a boss on every level.",
      technologies: ["TypeScript", "Three.js", "Blender", "Poki"],
      links: [
        { type: "Play on Poki", href: "https://poki.com/en/g/final-space" },
        { type: "Play", href: "https://codefantasy.games/play/final-space/" },
      ],
      image: "",
      media: "/assets/videos/final-space.mp4",
    },
    {
      title: "Creative Factory",
      href: "https://bullyentertainment.8thwall.app/creativefactory/",
      dates: "2022",
      active: true,
      description:
        "A WebXR world for Bully Entertainment that runs in the browser and on phones.",
      technologies: ["Three.js", "A-Frame", "WebXR", "Blender"],
      links: [{ type: "Website", href: "https://bullyentertainment.8thwall.app/creativefactory/" }],
      image: "",
      media: "/assets/videos/creative.mp4",
    },
    {
      title: "WholeSum",
      href: "https://wholesum.tech/",
      dates: "2025",
      active: true,
      description:
        "An AI product that analyses open-ended survey answers. I built its front end: file upload, analysis views, a dashboard, Stripe subscriptions and sign-in on AWS.",
      technologies: ["Next.js", "React", "TypeScript", "AWS", "Stripe"],
      links: [{ type: "Website", href: "https://wholesum.tech/" }],
      image: "",
      media: "/assets/images/wholesum.jpg",
    },
    {
      title: "Melsonic",
      href: "https://melsonic.com/",
      dates: "2025",
      active: true,
      description:
        "A music practice web app: record yourself, play along with a metronome synced to the sheet music.",
      technologies: ["Next.js", "React", "TypeScript", "Web Audio"],
      links: [{ type: "Website", href: "https://melsonic.com/" }],
      image: "",
      media: "/assets/images/melsonic.jpg",
    },
    {
      title: "Emerging Markets",
      href: "https://www.youtube.com/watch?v=cJoFPKdfNKQ",
      dates: "2020",
      active: true,
      description:
        "An iOS app with interactive 3D views that show how diseases affect people, built with Three.js and Vue inside a native shell.",
      technologies: ["Three.js", "Vue", "TypeScript", "iOS WKWebView"],
      links: [{ type: "Video", href: "https://www.youtube.com/watch?v=cJoFPKdfNKQ" }],
      image: "",
      media: "/assets/videos/emerging-markets.mp4",
    },
    {
      title: "TravelBusinessClass CRM",
      href: "https://travelbusinessclass.com/",
      dates: "2023",
      active: true,
      description:
        "A back-office CRM for leads and travel agents with live updates over WebSocket.",
      technologies: ["Vue 3", "Nuxt 3", "TypeScript", "WebSocket", "Tailwind CSS"],
      links: [{ type: "Website", href: "https://travelbusinessclass.com/" }],
      image: "",
      media: "/assets/videos/Travelbusinessclass.mp4",
    },
    {
      title: "Ferienchecker.at",
      href: "https://ferienchecker.at/",
      dates: "2018",
      active: true,
      description:
        "An events portal with memberships, built full-stack: PayPal and SMS payments, email notifications and PDF invoices.",
      technologies: ["Nuxt", "Vue", "Node.js", "Koa", "MySQL", "PayPal"],
      links: [{ type: "Website", href: "https://ferienchecker.at/" }],
      image: "",
      media: "/assets/videos/ferienchecker.mp4",
    },
    {
      title: "Wealty",
      href: "",
      dates: "2019",
      active: true,
      description:
        "Design and front end of the Wealty platform at Codefactory47: a theme with many component variations, API integrations and a custom user dashboard.",
      technologies: ["Vue", "WordPress", "Tailwind CSS", "UI/UX"],
      links: [],
      image: "",
      media: "/assets/videos/wealty.mp4",
    },
    {
      title: "Realtyspace",
      href: "",
      dates: "2017",
      active: true,
      description:
        "A top-rated real-estate theme on ThemeForest: customisable front end and WordPress integration.",
      technologies: ["WordPress", "Sass", "Bootstrap", "Theme development"],
      links: [],
      image: "",
      media: "/assets/videos/realtyspace.mp4",
    },
  ],
}
