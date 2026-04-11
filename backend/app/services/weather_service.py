import httpx
import redis
import json
import os
from datetime import datetime, timedelta
from typing import Optional, Dict, Any

# Redis setup for caching
REDIS_HOST = os.getenv("REDIS_HOST", "localhost")
REDIS_PORT = os.getenv("REDIS_PORT", 6379)
REDIS_DB = os.getenv("REDIS_DB", 0)

try:
    redis_client = redis.StrictRedis(host=REDIS_HOST, port=REDIS_PORT, db=REDIS_DB, decode_responses=True)
except Exception as e:
    print(f"Redis connection failed: {e}")
    redis_client = None

TOMORROW_API_KEY = os.getenv("TOMORROW_API_KEY")

class WeatherService:
    @staticmethod
    async def get_weather(location: str) -> Dict[str, Any]:
        """
        Fetch weather from Tomorrow.io with Redis caching (30min TTL).
        """
        if not location:
            return {"error": "No location provided"}

        cache_key = f"weather_v3:{location.lower().replace(' ', '_')}"
        
        # 1. Check Cache
        try:
            if redis_client:
                cached_data = redis_client.get(cache_key)
                if cached_data:
                    return json.loads(cached_data)
        except Exception as e:
            print(f"Redis get failed: {e}")

        # 2. Fetch from API (Open-Meteo)
        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                # Step A: Geocode the location to get coordinates
                geo_url = f"https://geocoding-api.open-meteo.com/v1/search?name={location}&count=1&language=en&format=json"
                geo_res = await client.get(geo_url)
                if geo_res.status_code != 200:
                    return {"error": "Geocoding failed", "temp": 0, "condition": "Unknown"}
                
                geo_data = geo_res.json()
                if not geo_data.get("results"):
                    return {"error": "Location not found", "temp": 0, "condition": "Unknown"}
                    
                lat = geo_data["results"][0]["latitude"]
                lon = geo_data["results"][0]["longitude"]
                resolved_name = geo_data["results"][0]["name"]

                # Step B: Fetch Open-Meteo Forecast
                weather_url = f"https://api.open-meteo.com/v1/forecast?latitude={lat}&longitude={lon}&current=temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code&hourly=temperature_2m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min,uv_index_max&timezone=auto"
                weather_res = await client.get(weather_url)
                
                if weather_res.status_code == 200:
                    data = weather_res.json()
                    current = data.get("current", {})
                    daily = data.get("daily", {})
                    hourly = data.get("hourly", {})
                    
                    def parse_code(c):
                        if c <= 3: return "Clear/Cloudy"
                        elif c <= 48: return "Foggy"
                        elif c <= 67: return "Rainy"
                        elif c <= 77: return "Snowy"
                        else: return "Stormy"

                    cond = parse_code(current.get("weather_code", 0))

                    uv_max = 0
                    if daily and "uv_index_max" in daily and len(daily["uv_index_max"]) > 0:
                        uv_max = daily["uv_index_max"][0]
                        
                    daily_forecast = []
                    if daily and "time" in daily:
                        for i in range(len(daily["time"])):
                            d_time = daily["time"][i]
                            d_day = datetime.strptime(d_time, "%Y-%m-%d").strftime("%a")
                            d_tmax = daily.get("temperature_2m_max", [])[i] if i < len(daily.get("temperature_2m_max", [])) else 0
                            d_tmin = daily.get("temperature_2m_min", [])[i] if i < len(daily.get("temperature_2m_min", [])) else 0
                            d_code = daily.get("weather_code", [])[i] if i < len(daily.get("weather_code", [])) else 0
                            daily_forecast.append({
                                "day": d_day,
                                "date": d_time,
                                "tempMax": round(d_tmax),
                                "tempMin": round(d_tmin),
                                "temp": round((d_tmax + d_tmin) / 2),
                                "condition": parse_code(d_code)
                            })
                            
                    hourly_forecast = []
                    if hourly and "time" in hourly:
                        now_str = datetime.now().isoformat()
                        # Find the first index where the time > now, or just take the first 24 items if timezone is tricky
                        # Open-Meteo returns hourly for several days. Let's just find the index for current hour
                        # actually, just taking the next 24 items starting from the index where time is approx >= now
                        start_idx = 0
                        current_time_iso = current.get("time", "")
                        if current_time_iso and current_time_iso in hourly["time"]:
                             start_idx = hourly["time"].index(current_time_iso)
                        
                        limit = min(start_idx + 24, len(hourly["time"]))
                        for i in range(start_idx, limit):
                            h_time = hourly["time"][i]
                            h_hour = datetime.strptime(h_time, "%Y-%m-%dT%H:%M").strftime("%I %p")
                            h_temp = hourly.get("temperature_2m", [])[i] if i < len(hourly.get("temperature_2m", [])) else 0
                            h_code = hourly.get("weather_code", [])[i] if i < len(hourly.get("weather_code", [])) else 0
                            hourly_forecast.append({
                                "time": h_hour,
                                "temp": round(h_temp),
                                "condition": parse_code(h_code)
                            })
                    
                    # Transform to our standard Master Dashboard format
                    processed = {
                        "location": resolved_name,
                        "temp": round(current.get("temperature_2m", 0)),
                        "condition": cond,
                        "humidity": current.get("relative_humidity_2m", 0),
                        "windSpeed": current.get("wind_speed_10m", 0),
                        "uvIndex": round(uv_max),
                        "lastUpdated": datetime.now().isoformat(),
                        "daily": daily_forecast,
                        "hourly": hourly_forecast
                    }
                    
                    # 3. Save to Cache (30 min)
                    try:
                        if redis_client:
                            redis_client.setex(cache_key, 1800, json.dumps(processed))
                    except Exception as e:
                        print(f"Redis set failed: {e}")
                    
                    return processed
                else:
                    return {"error": f"API returned {weather_res.status_code}", "temp": 0, "condition": "Unknown"}

        except Exception as e:
            return {"error": str(e), "temp": 0, "condition": "Error"}

weather_service = WeatherService()
