# FedSentiment — Asynchronous Federated Learning with Robust Aggregation

A **full-stack** application for **federated learning-based sentiment analysis** with a real async FL backend, robust aggregation, differential privacy, and malicious client detection. React frontend + FastAPI/PyTorch backend.

![React](https://img.shields.io/badge/React-18.2-blue) ![FastAPI](https://img.shields.io/badge/FastAPI-0.110-009688) ![PyTorch](https://img.shields.io/badge/PyTorch-2.2-ee4c2c) ![Tailwind](https://img.shields.io/badge/TailwindCSS-3.4-06b6d4) ![Chart.js](https://img.shields.io/badge/Chart.js-4.4-ff6384) ![PWA](https://img.shields.io/badge/PWA-Ready-8b5cf6)

---

## Features

### Frontend
- **Landing Page** — Parallax hero, 3D rotating globe, particle background, animated counters
- **Google OAuth** — Sign in with Google (+ demo mode fallback)
- **Dual Login** — Admin → Analytics Dashboard | Client → Training Interface
- **Admin Dashboard** — Live metrics, accuracy curves, client comparison, sentiment distribution, malicious detection panel, training history, activity feed
- **Client Dashboard** — File upload, real training via backend API, confetti on completion, personal accuracy chart
- **5 Unique Client Pages** — Each organization has its own data, color, and metrics
- **Dark Mode** — System-aware toggle with smooth transitions
- **Live API / Demo Mode** — Auto-detects backend; falls back to dummy data
- **WebSocket** — Real-time dashboard updates during training
- **PWA Ready** — Offline support, installable

### Backend (Python/FastAPI)
- **Async Federated Learning** — Staleness-aware asynchronous client updates
- **4 Robust Aggregation Methods** — FedAvg, Trimmed Mean, Coordinate-wise Median, Multi-Krum
- **Malicious Client Detection** — Cosine similarity, gradient norm anomaly (σ-threshold), Krum score outlier detection
- **Differential Privacy** — Gradient clipping (L2 norm) + Gaussian noise + privacy accounting (ε tracking)
- **Real PyTorch Model** — 3-layer MLP on TF-IDF features for 3-class sentiment classification
- **Synthetic Dataset** — 3000 samples, non-IID Dirichlet partitioning across 5 clients
- **REST API** — Admin metrics, client training, file upload, simulation
- **WebSocket** — Live push for aggregation events

## Tech Stack

| Layer | Technology |
| --- | --- |
| Frontend | React 18 + Vite 5 |
| Styling | Tailwind CSS 3.4 |
| Charts | Chart.js 4 + react-chartjs-2 |
| Animation | Framer Motion + CSS + Canvas |
| Auth | @react-oauth/google + JWT |
| Backend | FastAPI + Uvicorn |
| ML | PyTorch + scikit-learn |
| FL Engine | Custom async FL with Multi-Krum |
| Privacy | Differential Privacy (DP-SGD) |
| Real-time | WebSocket |

## Quick Start

### Frontend

```bash
# Install dependencies
npm install

# Start dev server (port 3000)
npm run dev

# Build for production
npm run build
```

### Backend

```bash
cd backend

# Create virtual environment
python -m venv venv
venv\Scripts\activate    # Windows
# source venv/bin/activate  # macOS/Linux

# Install dependencies
pip install -r requirements.txt

# Start server (port 8000)
python main.py
```

The frontend auto-detects the backend at `http://localhost:8000`. If the backend is not running, it falls back to demo mode with dummy data.

### Run FL Simulation

Once both are running, click **"Run Simulation"** on the admin dashboard, or use the API:

```bash
curl -X POST http://localhost:8000/api/admin/simulate?rounds=3&epochs=5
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
├── src/                         # React frontend
│   ├── main.jsx                 # Entry point
│   ├── App.jsx                  # Router + Chart.js
│   ├── index.css                # Tailwind + custom CSS
│   ├── services/
│   │   └── api.js               # Backend API client + WebSocket
│   ├── context/
│   │   ├── AuthContext.jsx      # Auth + Google OAuth
│   │   └── ThemeContext.jsx     # Dark mode
│   ├── components/              # Reusable UI components
│   ├── pages/
│   │   ├── Landing.jsx          # Hero + features + CTA
│   │   ├── Login.jsx            # OAuth + demo login
│   │   ├── AdminDashboard.jsx   # Analytics (live API or demo)
│   │   ├── ClientDashboard.jsx  # Training (live API or demo)
│   │   └── NotFound.jsx         # 404
│   ├── data/
│   │   └── dummyData.js         # Fallback mock data
│   └── hooks/
│       └── useAnimatedCounter.js
│
├── backend/                     # Python/FastAPI backend
│   ├── main.py                  # App entry point (uvicorn)
│   ├── config.py                # All hyperparameters
│   ├── requirements.txt         # Python dependencies
│   ├── models/
│   │   ├── sentiment_model.py   # PyTorch MLP
│   │   └── schemas.py           # Pydantic request/response
│   ├── data/
│   │   └── dataset.py           # Synthetic data + non-IID partition
│   ├── fl/
│   │   ├── aggregation.py       # FedAvg, Trimmed Mean, Median, Multi-Krum
│   │   ├── privacy.py           # DP: clipping + Gaussian noise + ε accounting
│   │   ├── detection.py         # Malicious client detection (3 methods)
│   │   └── server.py            # Async FL coordinator
│   └── api/
│       ├── routes_auth.py       # Demo + Google login
│       ├── routes_admin.py      # Admin endpoints
│       ├── routes_client.py     # Client endpoints + training
│       └── websocket.py         # Real-time updates
```

## API Endpoints

### Auth
| Method | Endpoint | Description |
| --- | --- | --- |
| POST | `/api/auth/demo-login` | Demo login (admin/client) |
| POST | `/api/auth/google` | Google OAuth login |

### Admin
| Method | Endpoint | Description |
| --- | --- | --- |
| GET | `/api/admin/metrics` | Global model metrics |
| GET | `/api/admin/accuracy-curve` | Accuracy & loss over rounds |
| GET | `/api/admin/client-comparison` | Per-client accuracy comparison |
| GET | `/api/admin/clients` | All client details |
| GET | `/api/admin/detection` | Malicious client detection results |
| GET | `/api/admin/activity` | Activity feed |
| GET | `/api/admin/privacy` | Differential privacy report |
| POST | `/api/admin/simulate` | Run FL simulation |
| POST | `/api/admin/aggregate` | Force aggregation |

### Client
| Method | Endpoint | Description |
| --- | --- | --- |
| GET | `/api/client/{id}/metrics` | Client metrics |
| POST | `/api/client/{id}/train` | Start local training |
| GET | `/api/client/{id}/train/status` | Training progress |
| POST | `/api/client/{id}/upload` | Upload dataset |

### WebSocket
| Endpoint | Description |
| --- | --- |
| `ws://localhost:8000/ws/updates` | Real-time training & aggregation events |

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
