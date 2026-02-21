# FedSentiment — Federated Sentiment Analysis UI

A production-ready frontend for **federated learning-based sentiment analysis**. Built with React, Tailwind CSS, Chart.js, and Framer Motion.

> **No backend/ML logic** — pure UI/UX showcasing how federated learning enables collaborative AI training without sharing private data.

![React](https://img.shields.io/badge/React-18.2-blue) ![Tailwind](https://img.shields.io/badge/TailwindCSS-3.4-06b6d4) ![Chart.js](https://img.shields.io/badge/Chart.js-4.4-ff6384) ![PWA](https://img.shields.io/badge/PWA-Ready-8b5cf6)

---

## Features

- **Landing Page** — Parallax hero, 3D rotating globe, particle background, animated counters
- **Google OAuth** — Sign in with Google (+ demo mode fallback)
- **Dual Login** — Admin → Analytics Dashboard | Client → Training Interface
- **Admin Dashboard** — 4 metric cards, accuracy curve, client comparison chart, sentiment doughnut, training history table, activity feed
- **Client Dashboard** — File upload, local training simulation with progress bar, confetti on completion, personal accuracy chart, training history
- **5 Unique Client Pages** — Each organization has its own data, color, and metrics
- **Dark Mode** — System-aware toggle with smooth transitions
- **Responsive** — Mobile-first, works on all screen sizes
- **PWA Ready** — Offline support, installable via manifest + service worker
- **60fps Animations** — Framer Motion, CSS animations, canvas rendering

## Tech Stack

| Layer | Technology |
| --- | --- |
| Framework | React 18 + Vite 5 |
| Styling | Tailwind CSS 3.4 |
| Charts | Chart.js 4 + react-chartjs-2 |
| Animation | Framer Motion + CSS + Canvas |
| Auth | @react-oauth/google |
| Routing | React Router v6 |
| State | Context API |
| Effects | canvas-confetti, custom particles |

## Quick Start

```bash
# Install dependencies
npm install

# Start dev server
npm run dev

# Build for production
npm run build

# Preview production build
npm run preview
```

## Google OAuth Setup (Optional)

1. Go to [Google Cloud Console](https://console.cloud.google.com/apis/credentials)
2. Create a new OAuth 2.0 Client ID (Web application)
3. Add `http://localhost:3000` to Authorized JavaScript Origins
4. Copy the Client ID and add it to `.env`:

```
VITE_GOOGLE_CLIENT_ID=your-client-id.apps.googleusercontent.com
```

> Without a configured Google Client ID, the app runs in **Demo Mode** with pre-configured test accounts.

## Deploy

### Vercel

```bash
npm run build
# Push to GitHub → Import in Vercel → Deploy
```

`vercel.json` is included for SPA routing.

### Netlify

```bash
npm run build
# Drag `dist/` folder to Netlify
```

`public/_redirects` is included for SPA routing.

## Project Structure

```
src/
├── main.jsx                 # Entry point
├── App.jsx                  # Router + Chart.js setup
├── index.css                # Tailwind + custom CSS
├── context/
│   ├── AuthContext.jsx       # Auth + Google OAuth
│   └── ThemeContext.jsx      # Dark mode
├── components/
│   ├── AnimatedCounter.jsx   # Scroll-triggered counter
│   ├── DarkModeToggle.jsx    # Theme toggle button
│   ├── FileUpload.jsx        # Drag & drop upload
│   ├── Globe3D.jsx           # Canvas 3D rotating globe
│   ├── LoadingSpinner.jsx    # Gradient spinner
│   ├── MetricCard.jsx        # Dashboard metric card
│   ├── ParticleBackground.jsx# Canvas particles
│   └── Sidebar.jsx           # Dashboard sidebar
├── pages/
│   ├── Landing.jsx           # Hero + features + CTA
│   ├── Login.jsx             # Google OAuth + demo login
│   ├── AdminDashboard.jsx    # Analytics overview
│   ├── ClientDashboard.jsx   # Training interface
│   └── NotFound.jsx          # 404 page
├── data/
│   └── dummyData.js          # Realistic mock data
└── hooks/
    └── useAnimatedCounter.js # Counter animation hook
```

## Demo Accounts

| Role | Name | Organization |
| --- | --- | --- |
| Admin | Dr. Sarah Chen | FedSentiment HQ |
| Client 1 | Dr. James Wilson | St. Mary's Hospital, NYC |
| Client 2 | Dr. Emily Park | Pacific Health, LA |
| Client 3 | Dr. Michael Torres | Midwest Medical, Chicago |
| Client 4 | Dr. Aisha Patel | Boston Research Institute |
| Client 5 | Dr. Liam Nakamura | Seattle Analytics Lab |

## License

MIT
