export type Project = {
  name: string;
  description?: string;
  type: 'web' | 'software' | 'hardware';
  manager?: string;
  techStack?: string[];
  purpose: string;
  status: 'planning' | 'ongoing' | 'completed';
  semester: string;
  members?: { name: string; role: string }[];
  githubUrl?: string;
  demoUrl?: string;
  image?: string;
  modelFile?: string;
};

const NCT_REPO_URL = 'https://github.com/rmit-nct/hub';

export const projects: Project[] = [
  {
    name: 'Neo Drone',
    description:
      'A drone project powered by the ESP32 microcontroller and programmed with ESP-IDF 5.0. The drone is controlled remotely using the ESP-Drone mobile app (Android), leveraging Wi-Fi communication for real-time flight control and navigation.',
    type: 'hardware',
    techStack: ['ESP32', 'C++', 'Dabble', 'Bluetooth Module'],
    status: 'completed',
    semester: 'B/2025',
    manager: 'Truong Minh Phu',
    members: [
      {
        name: 'Truong Minh Phu',
        role: 'Leader, Developer',
      },
      {
        name: 'Nguyen Le Vinh Quang',
        role: ' Developer',
      },
      {
        name: 'Phung Cong Khang',
        role: 'Developer',
      },
      {
        name: 'Cu Dinh Bach',
        role: 'Developer',
      },
      {
        name: 'Dang Trung Dung',
        role: 'Developer',
      },
    ],
    purpose:
      'The purpose of this project is to introduce members to embedded development for drones using the ESP32 platform. By working with ESP-IDF 5.0, PowerShell, and the ESP-Drone app, members gain practical experience in firmware development, wireless control systems, and real-time hardware interaction. The project helps bridge the gap between IoT, robotics, and aerospace applications by demonstrating how microcontrollers can be used to build and control flying systems.',
    githubUrl: 'https://github.com/rmit-nct/neo-spider',
  },
  {
    name: 'Neo Spider',
    description:
      'A robotics project using an ESP32 microcontroller, Bluetooth module, and the Dabble mobile app to remotely control a spider-like robot. The system allows wireless movement control and interactive commands through a smartphone interface.',
    type: 'hardware',
    techStack: ['ESP32', 'C++', 'Dabble', 'Bluetooth Module'],
    status: 'completed',
    semester: 'B/2025',
    manager: 'Tran Viet Duc',
    members: [
      {
        name: 'Tran Viet Duc',
        role: 'Leader, Developer',
      },
      {
        name: 'Huynh Ngoc Tai',
        role: 'Developer',
      },
      {
        name: 'Nguyen Quoc Huy',
        role: 'CAD Drafter, Developer',
      },
      {
        name: 'Tran Quang Minh',
        role: 'Developer',
      },
    ],
    purpose:
      'The purpose of this project is to help members explore embedded systems, wireless communication, and robotics control. By integrating the ESP32 with Bluetooth and Dabble, members gain hands-on experience in hardware programming, mobile connectivity, and real-time robot navigation, simulating practical applications in IoT and remote automation.',
    githubUrl: 'https://github.com/rmit-nct/neo-drone',
  },
  {
    name: 'Neo Display',
    description:
      'A C++ project using Arduino UNO to control and display information on an ST7920 LCD screen, such as text, menus, or simple graphics.',
    type: 'hardware',
    techStack: ['Arduino UNO', 'C++', 'ST7920'],
    status: 'completed',
    semester: 'B/2025',
    manager: 'Huynh Trong Khiem',
    members: [
      {
        name: 'Huynh Trong Khiem',
        role: 'Leader, Developer',
      },
      {
        name: 'Duong The Vong',
        role: 'Developer',
      },
      {
        name: 'Nguyen Tran Tuan Anh',
        role: 'Developer',
      },
    ],
    purpose:
      'The purpose of this project is to help members learn embedded programming with Arduino, focusing on how microcontrollers communicate with external hardware. By working with the ST7920 LCD, members will gain practical experience in C++ coding for hardware, serial communication, and real-time data display.',
  },
  {
    name: 'Neo Agent Meeting',
    description:
      'A Next.js-based agent that listens to Microsoft Teams meetings, transcribes audio using OpenAI’s Whisper, and generates structured meeting minutes with Google Gemini. The system integrates Microsoft Graph API for meeting access and automates the entire workflow from audio capture to final summary.',
    type: 'web',
    techStack: [
      'Next.js',
      'TypeScript',
      'Tailwind CSS',
      'Microsoft Graph API',
      'OpenAI Whisper',
      'Google Gemini',
    ],
    status: 'ongoing',
    semester: 'B/2025',
    manager: 'Nguyen Gia Khang',
    members: [
      {
        name: 'Nguyen Gia Khang',
        role: 'Leader, Developer',
      },
      {
        name: 'Nguyen Nghia Hiep',
        role: 'Tester',
      },
      {
        name: 'Pham Hoang Duong',
        role: 'Developer',
      },
      {
        name: 'Nguyen An Nhien',
        role: 'Developer',
      },
    ],
    purpose:
      'The purpose of this project is to explore the integration of cutting-edge AI tools and APIs to automate meeting documentation. By combining Next.js for the interface, Microsoft Graph API for Teams integration, Whisper for transcription, and Gemini for natural language generation, the project provides members with experience in building intelligent productivity tools that enhance collaboration and efficiency in real-world workflows.',
  },
  {
    name: 'Neo Rust App',
    description:
      'A console-based application in Rust for managing a library’s operations, such as adding, borrowing, returning, and tracking books.',
    type: 'software',
    techStack: ['Rust'],
    status: 'completed',
    semester: 'B/2025',
    manager: 'Nguyen Nghia Hiep',
    members: [
      {
        name: 'Nguyen Nghia Hiep',
        role: 'Leader, Tester',
      },
      {
        name: 'Nguyen Ngoc Luong',
        role: 'Developer',
      },
      {
        name: 'Tran Vinh Trong',
        role: 'Developer',
      },
    ],
    purpose:
      'The purpose of this project is to help members learn Rust fundamentals, including ownership, borrowing, error handling, and data management, while building a practical system that simulates real-world library operations.',
    githubUrl: 'https://github.com/rmit-nct/neo-rust-library',
  },
  {
    name: 'Neo Coffee App',
    description:
      'A console-based application in C++ for managing a coffee store’s operations, including adding, updating, viewing, and deleting menu items or sales records.',
    type: 'software',
    techStack: ['C++'],
    status: 'completed',
    semester: 'B/2025',
    manager: 'Pham Van Thanh Dat',
    members: [
      {
        name: 'Pham Van Thanh Dat',
        role: 'Leader, Developer',
      },
      {
        name: 'Pham Le Hoang Phu',
        role: 'Developer',
      },
      {
        name: 'Nguyen Ngoc Hiep',
        role: 'Developer',
      },
      {
        name: 'Dang Minh Tam',
        role: 'Developer',
      },
    ],
    purpose:
      'The purpose of this project is to help members apply core C++ concepts such as file handling, data structures, and object-oriented programming while simulating real-world store management tasks.',
    githubUrl: 'https://github.com/rmit-nct/neo-coffee-app-console',
  },
  {
    name: 'Neo What Weather',
    description:
      'A weather forecast website using React, TypeScript, Tailwind CSS, and a Weather API to display real-time weather updates.',
    type: 'web',
    techStack: ['React', 'TypeScript', 'Tailwind CSS', 'OpenWeather API'],
    status: 'completed',
    semester: 'B/2025',
    manager: 'Vo Minh Khoi',
    members: [
      {
        name: 'Vo Minh Khoi',
        role: 'Leader, Developer',
      },
      {
        name: 'Nguyen Van Hoang Tri',
        role: 'Developer',
      },
      {
        name: 'Huynh Tan Phuc',
        role: 'Developer',
      },
      {
        name: 'Pham Minh Dat',
        role: 'Developer',
      },
      {
        name: 'Dao Tien Dung',
        role: 'Developer',
      },
    ],
    purpose:
      'The purpose of this project is to provide our club members with hands-on experience in modern web development by building a weather forecast website using React, TypeScript, Tailwind CSS, and an external Weather API. Through this project, members will strengthen their understanding of component-based architecture, type safety, and responsive design, while also learning how to integrate third-party APIs into real-world applications. Beyond technical skills, the project encourages collaboration, problem-solving, and best practices in front-end development, preparing members for more advanced projects and professional opportunities.',
    githubUrl: 'https://github.com/rmit-nct/neo-what-weather',
  },
  {
    name: 'Neo Storage Console',
    description:
      'A console-based application for user authentication and item tracking. Provides a simple, local solution for managing item ownership without web complexity.',
    type: 'software',
    techStack: ['C++'],
    status: 'completed',
    semester: 'B/2025',
    manager: 'Nguyen Don Gia Phat',
    members: [
      {
        name: 'Nguyen Don Gia Phat',
        role: 'Leader, Developer',
      },
      {
        name: 'Truong Tan Quang',
        role: 'Developer',
      },
      {
        name: 'Phan Hoang Khang',
        role: 'Developer',
      },
      {
        name: 'Tran Hoang Minh',
        role: 'Developer',
      },
      {
        name: 'Do Le Minh Quan',
        role: 'Developer',
      },
    ],
    purpose:
      'The purpose of this project is to develop a console-based storage management system using C++. This project aims to help members strengthen their understanding of fundamental programming concepts such as file handling, data structures, object-oriented programming, and memory management. By simulating real-world storage operations (such as adding, updating, searching, and deleting records), the project will provide practical experience in designing efficient algorithms, structuring code for scalability, and improving problem-solving skills in a low-level programming environment.',
    githubUrl: 'https://github.com/rmit-nct/neo-storage-console',
  },
  {
    name: 'Blockchain Research',
    description:
      'A blockchain research project exploring distributed ledger technology through Python implementation, covering consensus mechanisms, smart contracts, and real-world applications.',
    type: 'software',
    techStack: ['Python'],
    status: 'completed',
    semester: 'A/2025',
    manager: 'Truong Gia Hy',
    members: [
      {
        name: 'Truong Gia Hy',
        role: 'Leader/Researcher',
      },
      {
        name: 'Nguyen Trong Tien',
        role: 'Developer/Researcher',
      },
      {
        name: 'Truong Tan Quang',
        role: 'Developer/Researcher',
      },
      {
        name: 'Do Le Minh Quan',
        role: 'Developer/Researcher',
      },
      {
        name: 'Phan Hoang Khang',
        role: 'Developer/Researcher',
      },
    ],
    purpose:
      'This research project aims to demystify blockchain technology beyond buzzwords, covering consensus mechanisms (PoW), smart contracts, digital signatures, and real-world applications in healthcare and supply chains. Through practical Python implementation, it demonstrates how blockchain data is securely linked, verified, and made immutable.',
    githubUrl: 'https://github.com/rmit-nct/blockchain-research',
    demoUrl:
      'https://www.linkedin.com/posts/rmit-nct_nct-research-unlocking-the-blockchain-blueprint-activity-7341333200109019138-lEd3?utm_source=share&utm_medium=member_desktop&rcm=ACoAAD1jrHcBcl7zQonu5cQd6QpLMvK6AS-LWyc',
  },
  {
    name: '[Ga] Remote-Controlled Car',
    description:
      'A remote-controlled car project featuring wireless control, real-time video streaming, and autonomous navigation capabilities.',
    type: 'hardware',
    techStack: ['Arduino', 'C++', 'Solid Work'],
    status: 'completed',
    semester: 'A/2025',
    manager: 'Le Van Chi Hoang',
    members: [
      {
        name: 'Le Van Chi Hoang',
        role: 'Leader, Hardware Developer',
      },
      {
        name: 'Nguyen Ngoc Thien Ngan',
        role: 'Hardware Developer',
      },
      {
        name: 'Duong The Vong',
        role: 'Software Engineer',
      },
      {
        name: 'Vo Dang Khoa',
        role: 'Software Developer',
      },
    ],
    purpose:
      'This project aims to create an advanced remote-controlled vehicle with wireless control capabilities, demonstrating embedded systems programming and hardware integration skills.',
    githubUrl: 'https://github.com/rmit-nct/remote-car-ga',
    image: '/media/projects/remote-car-3.jpeg',
  },
  {
    name: '[minhmoi] Remote-Controlled Car',
    description:
      'A remote-controlled car project featuring wireless control, real-time video streaming, and autonomous navigation capabilities.',
    type: 'hardware',
    techStack: ['Arduino', 'C++', 'Solid Work'],
    status: 'completed',
    semester: 'A/2025',
    manager: 'Cu Dinh Bach',
    members: [
      {
        name: 'Cu Dinh Bach',
        role: 'Leader, Hardware Developer',
      },
      {
        name: 'Nguyen Do Tuong Van',
        role: 'Hardware Developer',
      },
      {
        name: 'Tran Hoang Minh',
        role: 'Software Engineer',
      },
      {
        name: 'Nguyen Nghia Hiep',
        role: 'Software Developer',
      },
    ],
    purpose:
      'This project aims to create an advanced remote-controlled vehicle with wireless control capabilities, demonstrating embedded systems programming and hardware integration skills.',
    githubUrl: 'https://github.com/rmit-nct/remote-car-minhmoi',
    image: '/media/projects/remote-car-2.jpg',
  },
  {
    name: '[TDOC] Remote-Controlled Car',
    description:
      'A remote-controlled car project featuring wireless control, real-time video streaming, and autonomous navigation capabilities.',
    type: 'hardware',
    techStack: ['Arduino', 'C++', 'Solid Work'],
    status: 'completed',
    semester: 'A/2025',
    manager: 'Truong Duc Qui',
    members: [
      {
        name: 'Truong Duc Qui',
        role: 'Leader, Hardware Engineer',
      },
      {
        name: 'Mai Dang Khoa',
        role: 'Hardware Engineer',
      },
      {
        name: 'Pham Le Hoang Phu',
        role: 'Software Developer',
      },
    ],
    purpose:
      'This project aims to create an advanced remote-controlled vehicle with wireless control capabilities, demonstrating embedded systems programming and hardware integration skills.',
    githubUrl: 'https://github.com/rmit-nct/remote-car-three-dudes-one-car',
    demoUrl: 'https://www.youtube.com/watch?v=myx7Zmuy4rU',
    image: '/media/projects/remote-car-1.jpg',
    modelFile: '/media/glbmodel/three-dude-one-car.glb',
  },
  {
    name: 'NCT Krypto',
    description:
      'A real-time cryptocurrency price tracking application that displays live market data, price charts, and market trends for various cryptocurrencies.',
    type: 'web',
    techStack: ['Next.js', 'Typescript', 'Tailwind CSS'],
    status: 'completed',
    semester: 'A/2025',
    manager: 'Nguyen An Nhien',
    members: [
      {
        name: 'Nguyen An Nhien',
        role: 'Leader, Hardware Engineer',
      },
      {
        name: 'Chau Tung Nguyen',
        role: 'Developer',
      },
      {
        name: 'Nguyen Don Gia Phat',
        role: 'Web Designer',
      },
      {
        name: 'Nguyen Phuong Anh',
        role: 'Web Designer',
      },
      {
        name: 'Tran Dang Phuc',
        role: 'Web Designer',
      },
    ],
    purpose:
      'This project aims to provide users with up-to-date cryptocurrency market information, enabling them to monitor price movements, analyze trends, and make informed decisions about digital assets.',
    githubUrl: 'https://github.com/rmit-nct/nct-krypto',
    image: '/media/projects/nct-krypto.png',
  },
  {
    name: 'NCT Landing Page v2',
    description:
      'A completely redesigned landing page with modern UI/UX, enhanced user experience, and improved visual appeal.',
    type: 'web',
    techStack: ['Next.js', 'Typescript', 'Tailwind CSS'],
    status: 'completed',
    semester: 'A/2025',
    manager: 'Nguyen Gia Khang',
    purpose:
      "This project aims to create a more engaging and visually appealing landing page that better represents the club's identity and showcases our projects with improved design and user experience.",
    demoUrl:
      process.env.NODE_ENV === 'development'
        ? 'http://localhost:7803'
        : 'https://rmitnct.club/',
    githubUrl: NCT_REPO_URL,
  },
  {
    name: 'Neo Scanner',
    description:
      "An ID scanner used to retrieve student's name and ID in events.",
    type: 'web',
    techStack: ['Python', 'React.js'],
    status: 'completed',
    semester: 'A/2025',
    manager: 'Nguyen Gia Khang',
    purpose:
      "This project aims to save time for gathering participant's information.",
    demoUrl:
      process.env.NODE_ENV === 'development'
        ? 'http://localhost:7803/scanner'
        : 'https://rmitnct.club/scanner',
    githubUrl: NCT_REPO_URL,
  },
  {
    name: 'Neo Micromouse',
    description:
      'A micromouse robot with manual control and automatic navigation.',
    type: 'hardware',
    techStack: ['Arduino', 'C++', 'PlatformIO'],
    status: 'completed',
    semester: 'C/2024',
    manager: 'Huynh Hoang Duc',
    purpose:
      'This project aims to create a sophisticated micromouse capable of navigating mazes efficiently.',
    members: [
      { name: 'Huynh Hoang Duc', role: 'Leader, Hardware Engineer' },
      { name: 'Pham Ngoc Phu Vinh', role: 'Hardware Engineer' },
      { name: 'Tran Thanh Sang', role: 'Hardware Engineer' },
      { name: 'Nguyen Gia Khang', role: 'Software Developer' },
      { name: 'Tran Viet Duc', role: 'Software Developer' },
      { name: 'Ngo Van Tai', role: 'CAD Designer' },
      { name: 'Huynh Thai Duong', role: 'CAD Designer' },
    ],
  },
  {
    name: 'Neo Chess',
    description:
      'An in-house chess game with multiplayer and AI-based opponent.',
    type: 'web',
    techStack: [
      'Next.js',
      'Typescript',
      'Tailwind CSS',
      'Supabase Realtime',
      'Shadcn UI',
    ],
    status: 'completed',
    semester: 'B/2024',
    manager: 'Luong Ngoc Bao Tran',
    purpose:
      'A short-term project to demonstrate realtime multiplayer game development with cutting-edge technologies.',
    members: [
      { name: 'Luong Ngoc Bao Tran', role: 'Leader, Developer' },
      { name: 'Vo Hoang Phuc', role: 'Developer' },
    ],
    githubUrl: NCT_REPO_URL,
    demoUrl:
      process.env.NODE_ENV === 'development'
        ? 'http://localhost:7803/neo-chess'
        : 'https://rmitnct.club/neo-chess',
  },
  {
    name: 'Neo Crush',
    description:
      'The first stable release of Neo Crush with new features and improvements.',
    type: 'web',
    techStack: [
      'Next.js',
      'Typescript',
      'Tailwind CSS',
      'Supabase Realtime',
      'Shadcn UI',
    ],
    status: 'completed',
    semester: 'B/2024',
    manager: 'Vo Hoang Phuc',
    members: [
      { name: 'Vo Hoang Phuc', role: 'Leader, Developer' },
      { name: 'Huynh Tan Phat', role: 'Developer' },
      { name: 'Nguyen Gia Khang', role: 'Developer' },
      { name: 'Luong Ngoc Bao Tran', role: 'Developer' },
      { name: 'Nguyen Phuc Quynh Nhu', role: 'Designer' },
    ],
    purpose:
      'A short-term project to demonstrate realtime multiplayer game development with cutting-edge technologies.',
    githubUrl: NCT_REPO_URL,
    demoUrl:
      process.env.NODE_ENV === 'development'
        ? 'http://localhost:7803/neo-crush'
        : 'https://rmitnct.club/neo-crush',
  },
  {
    name: 'NCT Hub Landing Page',
    description:
      "The landing page showcasing the club's projects and activities.",
    type: 'web',
    techStack: ['Next.js', 'Typescript', 'Tailwind CSS'],
    status: 'completed',
    semester: 'B/2024',
    manager: 'Ngo Van Tai',
    purpose:
      'A revamp of the club landing page to showcase the club projects and activities.',

    members: [
      { name: 'Ngo Van Tai', role: 'Leader, Developer' },
      { name: 'Nguyen Phuong Anh', role: 'Developer' },
      { name: 'Luong Ngoc Bao Tran', role: 'Developer' },
      { name: 'Huynh Ngoc Nhat Mai', role: 'Developer' },
      { name: 'Nguyen Gia Khang', role: 'Developer' },
      { name: 'Tran Minh Thuan', role: 'Designer' },
      { name: 'Nguyen Phuc Quynh Nhu', role: 'Designer' },
    ],
    githubUrl: NCT_REPO_URL,
    demoUrl:
      process.env.NODE_ENV === 'development'
        ? 'http://localhost:7803/'
        : 'https://rmitnct.club/',
  },
  {
    name: 'NCT Hub',
    description:
      'The official web-based platform for RMIT Neo Culture Tech, based on Tuturuuu.',
    type: 'web',
    techStack: [
      'Next.js',
      'Turborepo',
      'Typescript',
      'Tailwind CSS',
      'Supabase',
      'Shadcn UI',
    ],
    status: 'completed',
    semester: 'B/2024',
    manager: 'Vo Hoang Phuc',
    purpose:
      'An informative digital platform for visitors as well as all-in-one management platform for core team members.',
    githubUrl: 'https://github.com/rmit-nct/hub',
    demoUrl:
      process.env.NODE_ENV === 'development'
        ? 'http://localhost:7803/'
        : 'https://rmitnct.club/',
    image: '/media/marketing/nct-hub-dashboard.jpg',
  },
  {
    name: 'Neo Movie Hub',
    description:
      'A movie streaming platform using React, React Router DOM, Tailwind CSS, and a The Movie Database API to display real-time movie updates.',
    type: 'web',
    techStack: ['React', 'Vite', 'Tailwind CSS', 'TMDB API'],
    status: 'completed',
    semester: 'A/2026',
    manager: 'Nguyen Tuan Kiet',
    members: [
      {
        name: 'Nguyen Tuan Kiet',
        role: 'Leader, Developer',
      },
      {
        name: 'Vo Hoang Hung',
        role: 'Developer',
      },
      {
        name: 'Nguyen Nhat Bang Anh',
        role: 'Developer',
      },
      {
        name: 'Mai Ho Tuan Anh',
        role: 'Developer',
      },
      {
        name: 'Dang Hoang Gia Khanh',
        role: 'Developer',
      },
    ],
    purpose:
      'The purpose of this project is our club members can browse movies and TV shows, watch trailers, explore cast information, read reviews, and discover similar content with a cinematic UI experience.',
    githubUrl: 'https://github.com/rmit-nct/neo-movie-hub-2.git',
  },
  {
    name: 'Neo Tic Tac Toe',
    description:
      'A python-based implementation of the classic Tic-Tac-Toe, evolved through three distinct stages of development featuring both Player vs Player and Player vs AI modes',
    type: 'software',
    techStack: ['Python'],
    status: 'completed',
    semester: 'C/2025',
    manager: 'Dang Hoang Gia Khanh',
    members: [
      {
        name: 'Dang Hoang Gia Khanh',
        role: 'Leader, Tester',
      },
      {
        name: 'Mai Ho Tuan Anh',
        role: 'Developer',
      },
      {
        name: 'Tran Hong Bao Ngoc',
        role: 'Developer',
      },
    ],
    purpose:
      'The purpose of this project is to help members learn Python that a console transitions from a command-line interface logic engine to a fully interactive graphical application powered by Pygame.',
    githubUrl: 'https://github.com/rmit-nct/NEOTicTacToe.git',
  },
  {
    name: 'Neo Flappy Bird',
    description:
      'A Flappy Bird game controlled by real-time arm movement via webcam, built with Pygame, OpenCV, and MediaPipe Pose Detection.',
    type: 'software',
    techStack: ['Python', 'Pygame'],
    status: 'completed',
    semester: 'A/2026',
    manager: 'Tran Vinh Trong',
    members: [
      {
        name: 'Tran Vinh Trong',
        role: 'Leader, Tester',
      },
      {
        name: 'Tran Hoang Minh',
        role: 'Developer',
      },
      {
        name: 'Nguyen Don Gia Phat',
        role: 'Developer',
      },
      {
        name: 'Nguyen Quoc Khanh',
        role: 'Developer',
      },
      {
        name: 'Tran Nhat Tien',
        role: 'Developer',
      },
    ],
    purpose:
      'The purpose of this project is to help members learn Python and build a gesture and motion capture through webcam that differ from the normal mouse click control',
    githubUrl: 'https://github.com/rmit-nct/neo-flappy-bird.git',
  },
  {
    name: 'Neo FloodFill',
    description:
      'A Python research project implementing, testing, and visualizing two Flood Fill algorithms — Recursive and Queue-based (BFS) — with an interactive Pygame GUI for BFS pathfinding.',
    type: 'software',
    techStack: ['Python'],
    status: 'completed',
    semester: 'A/2026',
    manager: 'Vo Minh Triet',
    members: [
      {
        name: 'Vo Minh Triet',
        role: 'Leader, Tester',
      },
      {
        name: 'Nguyen Hong My Ngoc',
        role: 'Developer',
      },
      {
        name: 'Nguyen Gia Phuc',
        role: 'Developer',
      },
      {
        name: 'Ngo Nguyen Quoc Anh',
        role: 'Developer',
      },
    ],
    purpose:
      'This project researches and implements Flood Fill from scratch in Python, comparing two different approaches: Recursive & Queue-based, Beyond just filling, we extend the BFS approach to find the shortest path between two points on a grid — visualized step-by-step in both the console and a Pygame GUI',
    githubUrl: 'https://github.com/rmit-nct/neo-flood-fill.git',
  },
  {
    name: 'Neo Meeting Summarizer',
    description:
      'The project aims to build a web-based application that allows users to upload or record a meeting (audio/video), automatically transcribe it, and generate a concise, AI-powered summary of the discussion',
    type: 'web',
    techStack: ['React', 'Javascript', 'Typescript', 'Nodejs'],
    status: 'completed',
    semester: 'B/2026',
    manager: 'Tran Hoang Minh',
    members: [
      {
        name: 'Dang Minh Tam',
        role: 'Leader, Tester',
      },
      {
        name: 'Nguyen Tuan Kiet',
        role: 'Developer',
      },
      {
        name: 'Nguyen Quoc Khanh',
        role: 'Developer',
      },
      {
        name: 'Tran Hoang Minh',
        role: 'Developer',
      },
      {
        name: 'Mai Dang Khoa',
        role: 'Developer',
      },
    ],
    purpose:
      'The motivation is to save time and reduce information loss in team and club meetings by turning raw recordings into fast, scannable takeaways. ',
    githubUrl: 'https://github.com/rmit-nct/Meeting-Summarizer.git',
  },
  {
    name: 'Neo DrawAI',
    description:
      'NEO DrawAI is a real-time collaborative drawing web application where users can interact with this website by using gestures to draw through webcams',
    type: 'web',
    techStack: ['React', 'Nextjs', 'Tailwind/Bootstrap', 'Gemini API'],
    status: 'completed',
    semester: 'B/2026',
    manager: 'Tran Vinh Trong',
    members: [
      {
        name: 'Tran Duc Khang',
        role: 'Leader, Tester',
      },
      {
        name: 'Tram Anh Tuan',
        role: 'Developer',
      },
      {
        name: 'Mai Ho Tuan Anh',
        role: 'Developer',
      },
      {
        name: 'Tran Vinh Trong',
        role: 'Developer',
      },
    ],
    purpose:
      'The website is inspired by the idea of quick doodle recognition games such as Google Quick, Draw!, but NEO DrawAI will focus, AI-assisted guessing and real-time gesture interactions.',
    githubUrl: 'https://github.com/rmit-nct/DrawAI.git',
  },
  {
    name: 'Neo Recipe website',
    description:
      'NEO Recipe is a full-stack recipe sharing platform where users can discover top-rated recipes and post their own recipe to share it to the community',
    type: 'web',
    techStack: ['React', 'Vite', 'Typescript', 'Expressjs', 'Postman'],
    status: 'completed',
    semester: 'B/2026',
    manager: 'Dang Hoang Gia Khanh',
    members: [
      {
        name: 'Dang Hoang Gia Khanh',
        role: 'Leader, Tester',
      },
      {
        name: 'Nguyen Gia Phuc',
        role: 'Developer',
      },
      {
        name: 'Nguyen Huynh Minh Khoa',
        role: 'Developer',
      },
      {
        name: 'Vo Minh Triet',
        role: 'Developer',
      },
    ],
    purpose:
      'The goal is to implement and build an interactive website that allows users to post, share and comment about the food and bakery recipes, all presented in a clean and responsive UI.   ',
    githubUrl: 'https://github.com/rmit-nct/Recipe-Website.git',
  },
  {
    name: 'Neo To-Do List',
    description:
      'The product should help a team convert weekly goals into assigned, trackable tasks without becoming a fullproject-management platform',
    type: 'web',
    techStack: ['React', 'Vite', 'Typescript'],
    status: 'completed',
    semester: 'B/2026',
    manager: 'Tran Hong Bao Ngoc',
    members: [
      {
        name: 'Tran Thi Ha Phuong',
        role: 'Leader, Tester',
      },
      {
        name: 'Nguyen Hong My Ngoc',
        role: 'Developer',
      },
      {
        name: 'Tran Hong Bao Ngoc',
        role: 'Developer',
      },
      {
        name: 'Ngo Yen Thy',
        role: 'Developer',
      },
    ],
    purpose:
      'The app solves this by centering the experience on a shared weekly sprint board and a personal Today view',
    githubUrl: 'https://github.com/rmit-nct/ToDo-List.git',
  },
  {
    name: 'Neo Messenger Clone',
    description:
      'The product combines persistent direct and small-group conversations with photo stories that automatically expire after 24 hours',
    type: 'web',
    techStack: ['React', 'Vite', 'Typescript'],
    status: 'completed',
    semester: 'B/2026',
    manager: 'Tran Nhat Tien',
    members: [
      {
        name: 'Duong Chan Phong',
        role: 'Leader, Tester',
      },
      {
        name: 'Nguyen Dang Quoc An',
        role: 'Developer',
      },
      {
        name: 'Tran Minh Nghia',
        role: 'Developer',
      },
      {
        name: 'Nguyen Don Gia Phat',
        role: 'Developer',
      },
      {
        name: 'Tran Nhat Tien',
        role: 'Developer',
      },
    ],
    purpose:
      'The app separates permanent conversation from short-lived visual updates: chat is used for coordination, while stories show what is happening now',
    githubUrl: 'https://github.com/rmit-nct',
  },
  {
    name: 'Neo Book Finder',
    description:
      'Book Finder is a frontend-only web application that lets users search for books by title, author, or keyword and browse the results — covers, authors, publish years — pulled live from the free, key-less Open Library API',
    type: 'web',
    techStack: ['HTML/CSS', 'Javascript', 'REST API'],
    status: 'ongoing',
    semester: 'B/2026',
    manager: 'Vo Hoang Hung',
    members: [
      {
        name: 'Vo Hoang Hung',
        role: 'Developer',
      },
      {
        name: 'Nguyen Ngoc Quang Dang',
        role: 'Developer',
      },
      {
        name: 'Nguyen Trong Giap',
        role: 'Developer',
      },
      {
        name: 'Nguyen Khanh Nguyen',
        role: 'Developer',
      },
    ],
    purpose:
      'This is intentionally simple to start (a single search box and a results grid) but leaves clear, natural directions to extend for students who want to go further',
    githubUrl: 'https://github.com/rmit-nct/Book-Finder.git',
  },
  {
    name: 'Neo React2Shell',
    description:
      'This project is an academic deep-dive into CVE-2025-55182, publicly known as “React2Shell” — a critical (CVSS 10.0), unauthenticated remote code execution vulnerability affecting React Server Components and frameworks built on top of them, most notably Next.js (tracked separately as CVE-2025-66478)',
    type: 'web',
    techStack: ['Python'],
    status: 'completed',
    semester: 'B/2026',
    manager: 'Nguyen Le Hien Thu',
    members: [
      {
        name: 'Nguyen Le Hien Thu',
        role: 'Developer',
      },
      {
        name: 'Ngo Nguyen Quoc Anh',
        role: 'Developer',
      },
      {
        name: 'Luong Quoc Viet',
        role: 'Developer',
      },
    ],
    purpose:
      'The goal is purely defensive and educational: to understand how the vulnerability class works conceptually, how it has been exploited in real-world campaigns according to public vendor threat intelligence, how to detect exposure to it, and how to mitigate or remediate it',
    githubUrl: 'https://github.com/rmit-nct/React2Shell.git',
  },
  {
    name: 'Neo Weather',
    description:
      'The device is driven by an ESP32, controlling a set of environmental sensors, streaming temperature, humidity, and pressure data in realtime to a web-based dashboard',
    type: 'hardware',
    techStack: ['ESP32'],
    status: 'completed',
    semester: 'B/2026',
    manager: 'Vu Anh Duc',
    members: [
      {
        name: 'Vu Anh Duc',
        role: 'Developer',
      },
      {
        name: 'Nguyen Phi Hung',
        role: 'Developer',
      },
      {
        name: 'Lai Huy Vu',
        role: 'Developer',
      },
      {
        name: 'Nguyen Dinh Song Phuong',
        role: 'Developer',
      },
    ],
    purpose:
      'To build a modular platform that allows for the addition of advanced sensors/features',
    githubUrl: 'https://github.com/rmit-nct/NeoWeather.git',
  },
  {
    name: 'Neo Gesture Car',
    description:
      'Drive the club Bluetooth car with bare-hand gestures seen by a camera instead of a phone controller. It reuses the NEO HandNav hand tracker and gesture classifier, adds a car mode that turns gestures into drive commands, and sends them over an HC-05 serial link to upgraded car firmware with automatic stop and a fixed safe speed.',
    type: 'hardware',
    techStack: [
      'Arduino Uno',
      'HC-05 Bluetooth',
      'L298N',
      'Python',
      'MediaPipe',
      'OpenCV',
      'pyserial',
    ],
    status: 'ongoing',
    semester: 'C/2026',
    manager: 'Vu Anh Duc',
    members: [
      {
        name: 'Vu Anh Duc',
        role: 'Leader, Developer',
      },
      {
        name: 'Nha Truc',
        role: 'Developer',
      },
      {
        name: 'Lai Huy Vu',
        role: 'Developer',
      },
      {
        name: 'Nguyen Duc Hoang Anh',
        role: 'Developer',
      },
      {
        name: 'Nguyen Dinh Song Phuong',
        role: 'Developer',
      },
    ],
    purpose:
      'To join two existing club projects, NEO HandNav and the club remote-controlled car, into one product, giving members hands-on experience with computer vision, Bluetooth serial communication and safety-first embedded firmware.',
    githubUrl: 'https://github.com/rmit-nct/NeoGestureCar',
  },
  {
    name: 'Neo Recon Monitor',
    description:
      'A lightweight automated reconnaissance and attack surface monitoring system that discovers subdomains, collects DNS records and detects active web services across authorized domains. It stores scan snapshots, compares successive scans to detect changes and sends notifications through a Discord webhook.',
    type: 'software',
    techStack: [
      'Python',
      'subfinder',
      'httpx',
      'dnspython',
      'SQLite',
      'Discord Webhooks',
    ],
    status: 'ongoing',
    semester: 'C/2026',
    manager: 'Nguyen Le Hien Thu',
    members: [
      {
        name: 'Nguyen Le Hien Thu',
        role: 'Leader, Developer',
      },
      {
        name: 'Nguyen Dang Quoc An',
        role: 'Developer',
      },
      {
        name: 'Nguyen Tuan Kiet',
        role: 'Developer',
      },
      {
        name: 'Le Nhat Minh',
        role: 'Developer',
      },
      {
        name: 'Luong Quoc Viet',
        role: 'Developer',
      },
    ],
    purpose:
      'To provide a simple and reliable way to monitor external assets over time within authorized scope only, teaching members defensive security practices such as allowlist validation, change detection and alerting.',
    githubUrl: 'https://github.com/rmit-nct/Neo-Recon-Monitor',
  },
  {
    name: 'Neo Chatbot Assistant',
    description:
      'A public AI chatbot for the NCT Hub website that answers questions about the club, including its history, Executive Board, departments, previous projects and events. It uses retrieval-augmented generation over a club knowledge base and cites the source of every answer, with no login required.',
    type: 'web',
    techStack: [
      'Python',
      'FastAPI',
      'React',
      'TypeScript',
      'Vite',
      'Tailwind CSS',
      'shadcn/ui',
      'Supabase',
      'pgvector',
      'OpenRouter',
    ],
    status: 'ongoing',
    semester: 'C/2026',
    manager: 'Dang Minh Tam',
    members: [
      {
        name: 'Dang Minh Tam',
        role: 'Leader, Developer',
      },
      {
        name: 'Nguyen Ngoc Quang Dang',
        role: 'Developer',
      },
      {
        name: 'Truong Kiem Minh',
        role: 'Developer',
      },
      {
        name: 'Hoang Dinh Thinh',
        role: 'Developer',
      },
      {
        name: 'Tran Vinh Trong',
        role: 'Developer',
      },
    ],
    purpose:
      'To give new members and visitors one place to get answers about the club instead of searching Facebook posts and Drive, while teaching members how to build a RAG pipeline on the NCT Hub stack.',
    githubUrl: 'https://github.com/rmit-nct/Neo-ChatBot-Assistant',
  },
  {
    name: 'Neo Ambient Mixer',
    description:
      'A web-based relaxation app with atmospheric visual scenes and an ambient sound mixer. Users switch between scenes such as Rainy Cabin and Ocean Escape, mix six independent sound channels, apply presets, set a sleep timer and keep their preferences between sessions.',
    type: 'web',
    techStack: ['HTML5', 'CSS3', 'JavaScript', 'localStorage'],
    status: 'ongoing',
    semester: 'C/2026',
    manager: 'Ta Quang Thanh',
    members: [
      {
        name: 'Ta Quang Thanh',
        role: 'Leader, Developer',
      },
      {
        name: 'Ngo Yen Thy',
        role: 'Developer',
      },
      {
        name: 'Tran Hong Bao Ngoc',
        role: 'Developer',
      },
      {
        name: 'Bui Ngoc Khoi Nguyen',
        role: 'Developer',
      },
    ],
    purpose:
      'To create a simple and visually appealing platform that helps users relax, focus or unwind, while teaching members modular front-end development and browser audio handling.',
    githubUrl: 'https://github.com/rmit-nct/Neo-Ambient-Mixer',
  },
  {
    name: 'Neo Bin',
    description:
      'A smart, touchless trash bin driven by an Arduino UNO. An HC-SR04 ultrasonic sensor detects a hand or person in front of the bin, a servo lifts the lid automatically and closes it again after a short delay, all running on portable battery power.',
    type: 'hardware',
    techStack: ['Arduino UNO', 'HC-SR04', 'Servo Motor', '18650 Battery'],
    status: 'ongoing',
    semester: 'C/2026',
    manager: 'Nguyen Huynh Minh Khoi',
    members: [
      {
        name: 'Nguyen Huynh Minh Khoi',
        role: 'Leader, Developer',
      },
      {
        name: 'Nguyen Tuan Thanh',
        role: 'Developer',
      },
      {
        name: 'Phan Hung Khoa',
        role: 'Developer',
      },
    ],
    purpose:
      'To introduce members to sensors, actuators, wiring and basic embedded programming through a modular platform that can be extended with extra sensors and features later.',
  },
  {
    name: 'Neo Scoreboard',
    description:
      'A mechanical "digital clock"-style two-team scoreboard showing 00–99 for each team. Each of the four 7-segment digits is built from servo-driven segments, 28 SG90 servos in total, controlled by an Arduino UNO through two PCA9685 PWM boards and updated with four push buttons.',
    type: 'hardware',
    techStack: [
      'Arduino UNO',
      'PCA9685',
      'SG90 Servo',
      'LM2596',
      '18650 Battery',
    ],
    status: 'ongoing',
    semester: 'C/2026',
    manager: 'Pham Thoi Ngo Huy',
    members: [
      {
        name: 'Pham Thoi Ngo Huy',
        role: 'Leader, Developer',
      },
      {
        name: 'Nguyen Tuyen',
        role: 'Developer',
      },
      {
        name: 'Le Hoang Thinh',
        role: 'Developer',
      },
      {
        name: 'Nguyen Le Hoang Nguyen',
        role: 'Developer',
      },
    ],
    purpose:
      'To teach members how to drive many servos at once over I2C and design a safe battery power system, building a modular platform that can later become a real clock, countdown timer or remote-controlled scoreboard.',
  },
  {
    name: 'Neo Internal Workspace',
    description:
      'One installable web app where applicants, members, managers and the Executive Board work from the same data. Phase 1 covers recruitment for all three departments, membership and member fee, and the semester workflow of the Tech department, replacing scattered forms, spreadsheets and standalone tools.',
    type: 'web',
    techStack: ['Next.js', 'TypeScript', 'Supabase', 'Turborepo', 'PWA'],
    status: 'ongoing',
    semester: 'C/2026',
    manager: 'Nguyen Phuc Thinh',
    members: [
      {
        name: 'Nguyen Phuc Thinh',
        role: 'Leader, Developer',
      },
      {
        name: 'Tran Duc Khang',
        role: 'Developer',
      },
      {
        name: 'Nguyen Trong Giap',
        role: 'Developer',
      },
      {
        name: 'Hoang Hieu Minh',
        role: 'Developer',
      },
    ],
    purpose:
      'To remove duplicated data and repeated manual work across semesters, and to protect applicant privacy by moving club operations into a single role-based workspace built inside the official NCT monorepo.',
    githubUrl: 'https://github.com/rmit-nct/Neo-Internal-Workspace',
  },
];
