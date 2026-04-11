# SmartTrip AI - Backend API

The SmartTrip AI backend is a modular, robust API built with [FastAPI](https://fastapi.tiangolo.com/). It serves as the orchestration layer for AI-driven travel planning, itinerary management, and real-time travel services.

## 🚀 Features

- **🔐 Authentication**: Secure JWT-based authentication system with password hashing (bcrypt).
- **🗺️ AI Itinerary Engine**: Advanced trip planning powered by Mistral AI and CrewAI agents.
- **💬 Conversational UI Support**: Backend logic for real-time travel chat and destination insights.
- **👥 Group Management**: Shared trip functionality with member synchronization and group tracking.
- **🚨 Safety & Medical**: Integration of safety protocols and medical information management for travelers.
- **✈️ Bookings & Logistics**: Management of travel reservations and logistics.
- **📡 External Integrations**: 
  - **SerpAPI**: Real-time search and data gathering.
  - **Tomorrow.io**: Weather data for travel planning.
  - **Mistral AI**: Core LLM orchestration.

## 🛠️ Tech Stack

- **Framework**: FastAPI
- **Server**: Uvicorn
- **ORM**: SQLAlchemy (Async support via `aiomysql`)
- **Database**: MySQL
- **AI Orchestration**: CrewAI & LangChain
- **Validation**: Pydantic v2
- **Security**: Python-jose (JWT) & Passlib

## 📋 Prerequisites

- Python 3.10+
- MySQL Server
- Active API keys for Mistral AI and SerpAPI

## ⚙️ Configuration

Create a `.env` file in the `backend` root with the following variables:

```env
PORT=5000
DB_HOST=localhost
DB_USER=your_user
DB_PASSWORD=your_password
DB_NAME=smart_trip
MISTRAL_API_KEY=your_mistral_key
SERPAPI_API_KEY=your_serpapi_key
JWT_SECRET=your_jwt_secret_key
TOMORROW_API_KEY=your_tomorrow_key
```

## 🛠️ Installation & Setup

1. **Navigate to the backend directory**:
   ```bash
   cd backend
   ```

2. **Create and activate a virtual environment**:
   ```bash
   python -m venv venv
   # On Windows:
   .\venv\Scripts\activate
   # On Linux/macOS:
   source venv/bin/activate
   ```

3. **Install dependencies**:
   ```bash
   pip install -r requirements.txt
   ```

4. **Initialize the database**:
   ```bash
   python init_db.py
   ```

## 🏃 Running the Application

Start the development server with:
```bash
python main.py
```
The API will be available at `http://localhost:5000`.

### API Documentation
Once the server is running, you can access the interactive documentation:
- **Swagger UI**: `http://localhost:5000/docs`
- **ReDoc**: `http://localhost:5000/redoc`

## 📁 Project Structure

- `app/routers`: API endpoint definitions (auth, trips, chat, etc.).
- `app/models`: SQLAlchemy database models.
- `app/schemas`: Pydantic data validation schemas.
- `app/services`: Business logic and external API integrations.
- `app/agents`: Multi-agent orchestration logic (CrewAI).
- `app/adapters`: Data mapping and translation layers.

---

Designed and developed for the SmartTrip AI Ecosystem.
