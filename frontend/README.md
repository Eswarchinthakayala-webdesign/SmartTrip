# SmartTrip AI - Frontend

SmartTrip AI is a modern web application designed to revolutionize travel planning through AI-driven insights, real-time tracking, and comprehensive itinerary management.

## ✨ Features

- **🤖 AI Travel Concierge**: Custom itinerary generation using state-of-the-art LLMs (Gemini & Mistral).
- **✈️ Live Flight Tracking**: Real-time flight status and details integration.
- **💰 Expense Management**: Visual budget tracking and expense categorization using interactive charts.
- **📅 Smart Itineraries**: Interactive, day-by-day travel planning with rich media support.
- **🎨 Premium UI/UX**: Built with a focus on aesthetics using Tailwind CSS, Framer Motion, and shadcn/ui.
- **🌓 Dark Mode**: Fully responsive design with seamless light/dark mode transitions.

## 🚀 Tech Stack

- **Core**: [React 18](https://reactjs.org/) + [TypeScript](https://www.typescriptlang.org/)
- **Build Tool**: [Vite](https://vitejs.dev/)
- **Styling**: [Tailwind CSS](https://tailwindcss.com/)
- **Components**: [shadcn/ui](https://ui.shadcn.com/) based on [Radix UI](https://www.radix-ui.com/)
- **Animations**: [Framer Motion](https://www.framer.com/motion/)
- **Data Fetching**: [TanStack Query (React Query)](https://tanstack.com/query/latest)
- **Routing**: [React Router v6](https://reactrouter.com/)
- **Icons**: [Lucide React](https://lucide.dev/)

## 🛠️ Getting Started

### Prerequisites

- Node.js (v18 or higher)
- npm or bun

### Installation

1. Clone the repository:
   ```bash
   git clone <repository-url>
   cd frontend
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Configure environment variables:
   Create a `.env` file in the `frontend` root:
   ```env
   VITE_API_BASE_URL=http://localhost:8000
   ```

4. Start the development server:
   ```bash
   npm run dev
   ```

## 🏗️ Project Structure

- `src/components`: Reusable UI components (shadcn/ui).
- `src/components/modules`: Feature-specific modules (ItineraryManager, FlightTracker, etc.).
- `src/pages`: Application pages and route components.
- `src/hooks`: Custom React hooks for state and data management.
- `src/services`: API integration and service logic.
- `src/lib`: Utility functions and configuration.

## 📝 Scripts

- `npm run dev`: Starts development server.
- `npm run build`: Builds the application for production.
- `npm run lint`: Runs ESLint for code quality checks.
- `npm run preview`: Locally previews the production build.

---

Developed with ❤️ by the SmartTrip AI Team.
