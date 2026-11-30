"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Cloud,
  CloudLightning,
  CloudRain,
  CloudSnow,
  CloudSun,
  Clock3,
  Droplets,
  MapPin,
  RefreshCw,
  Sun,
  Thermometer,
  Wind,
} from "lucide-react";

type WeatherData = {
  temperature: number;
  feelsLike: number;
  humidity: number;
  wind: number;
  code: number;
  high: number;
  low: number;
};

type WeatherLocation = {
  latitude: number;
  longitude: number;
  label: string;
};

const DEFAULT_LOCATION: WeatherLocation = {
  latitude: 9.9312,
  longitude: 76.2673,
  label: "Kochi",
};

const LOCATION_STORAGE_KEY = "pcc-weather-location";
const WEATHER_REFRESH_MS = 30 * 60 * 1000;

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isWeatherData(value: unknown): value is WeatherData {
  if (!value || typeof value !== "object") return false;

  const candidate = value as Partial<WeatherData>;
  return (
    isFiniteNumber(candidate.temperature) &&
    isFiniteNumber(candidate.feelsLike) &&
    isFiniteNumber(candidate.humidity) &&
    isFiniteNumber(candidate.wind) &&
    isFiniteNumber(candidate.code) &&
    isFiniteNumber(candidate.high) &&
    isFiniteNumber(candidate.low)
  );
}

function isWeatherLocation(value: unknown): value is WeatherLocation {
  if (!value || typeof value !== "object") return false;

  const candidate = value as Partial<WeatherLocation>;
  return (
    typeof candidate.latitude === "number" &&
    Number.isFinite(candidate.latitude) &&
    candidate.latitude >= -90 &&
    candidate.latitude <= 90 &&
    typeof candidate.longitude === "number" &&
    Number.isFinite(candidate.longitude) &&
    candidate.longitude >= -180 &&
    candidate.longitude <= 180 &&
    typeof candidate.label === "string" &&
    candidate.label.length > 0
  );
}

function weatherDescription(code: number) {
  if (code === 0) return "Clear sky";
  if (code === 1) return "Mainly clear";
  if (code === 2) return "Partly cloudy";
  if (code === 3) return "Overcast";
  if ([45, 48].includes(code)) return "Foggy";
  if ([51, 53, 55, 56, 57].includes(code)) return "Drizzle";
  if ([61, 63, 65, 66, 67].includes(code)) return "Rain";
  if ([71, 73, 75, 77, 85, 86].includes(code)) return "Snow";
  if ([80, 81, 82].includes(code)) return "Rain showers";
  if ([95, 96, 99].includes(code)) return "Thunderstorm";
  return "Current conditions";
}

function WeatherIcon({ code }: { code: number }) {
  if (code === 0) return <Sun size={34} strokeWidth={1.7} />;
  if ([1, 2].includes(code)) return <CloudSun size={34} strokeWidth={1.7} />;
  if (code === 3 || [45, 48].includes(code)) {
    return <Cloud size={34} strokeWidth={1.7} />;
  }
  if ([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82].includes(code)) {
    return <CloudRain size={34} strokeWidth={1.7} />;
  }
  if ([71, 73, 75, 77, 85, 86].includes(code)) {
    return <CloudSnow size={34} strokeWidth={1.7} />;
  }
  if ([95, 96, 99].includes(code)) {
    return <CloudLightning size={34} strokeWidth={1.7} />;
  }
  return <CloudSun size={34} strokeWidth={1.7} />;
}

function formatClock(date: Date) {
  return new Intl.DateTimeFormat("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
    timeZone: "Asia/Kolkata",
  }).format(date);
}

function formatDate(date: Date) {
  return new Intl.DateTimeFormat("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  }).format(date);
}

export default function OverviewClockWeather() {
  const [now, setNow] = useState<Date | null>(null);
  const [location, setLocation] = useState<WeatherLocation>(DEFAULT_LOCATION);
  const [locationReady, setLocationReady] = useState(false);
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [locating, setLocating] = useState(false);

  useEffect(() => {
    setNow(new Date());
    const clockInterval = window.setInterval(() => {
      setNow(new Date());
    }, 1000);

    try {
      const savedLocation = window.localStorage.getItem(LOCATION_STORAGE_KEY);
      if (savedLocation) {
        const parsed: unknown = JSON.parse(savedLocation);
        if (isWeatherLocation(parsed)) {
          setLocation(parsed);
        }
      }
    } catch {
      // Continue with Kochi when browser storage is unavailable or invalid.
    }

    setLocationReady(true);
    return () => window.clearInterval(clockInterval);
  }, []);

  const loadWeather = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const params = new URLSearchParams({
        latitude: String(location.latitude),
        longitude: String(location.longitude),
      });
      const response = await fetch(`/api/weather?${params.toString()}`, {
        cache: "no-store",
      });
      const result: unknown = await response.json();

      if (!response.ok) {
        const message =
          result &&
          typeof result === "object" &&
          "error" in result &&
          typeof result.error === "string"
            ? result.error
            : "Couldn't load weather right now.";
        throw new Error(message);
      }

      if (!isWeatherData(result)) {
        throw new Error("The weather service returned incomplete data.");
      }

      setWeather(result);
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : "Couldn't load weather right now."
      );
    } finally {
      setLoading(false);
    }
  }, [location]);

  useEffect(() => {
    if (!locationReady) return;

    void loadWeather();
    const refreshInterval = window.setInterval(() => {
      void loadWeather();
    }, WEATHER_REFRESH_MS);

    return () => window.clearInterval(refreshInterval);
  }, [locationReady, loadWeather]);

  function useMyLocation() {
    if (!navigator.geolocation) {
      setError("Location access isn't supported by this browser.");
      return;
    }

    setLocating(true);
    setError("");
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const nextLocation: WeatherLocation = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          label: "My location",
        };

        setLocation(nextLocation);
        try {
          window.localStorage.setItem(
            LOCATION_STORAGE_KEY,
            JSON.stringify(nextLocation)
          );
        } catch {
          // The selected location still works for this session.
        }
        setLocating(false);
      },
      (positionError) => {
        setError(
          positionError.code === 1
            ? "Location permission was denied. Weather will continue using the saved location."
            : "Couldn't determine your location. Please try again."
        );
        setLocating(false);
      },
      {
        enableHighAccuracy: false,
        timeout: 10000,
        maximumAge: 10 * 60 * 1000,
      }
    );
  }

  return (
    <section className="overview-widgets" aria-label="Local time and weather">
      <article className="overview-clock-card">
        <div className="overview-widget-label">
          <Clock3 size={16} />
          <span>LOCAL TIME</span>
          <span className="overview-widget-meta">IST</span>
        </div>
        <div className="overview-clock-time" aria-live="off">
          {now ? formatClock(now) : "--:--:--"}
        </div>
        <div className="overview-clock-date">
          {now ? formatDate(now) : "Loading date…"}
        </div>
      </article>

      <article className="overview-weather-card">
        <div className="overview-widget-label">
          <CloudSun size={16} />
          <span>WEATHER</span>
          <span className="overview-widget-meta">{location.label}</span>
        </div>

        <div className="overview-weather-main">
          <div className="overview-weather-icon">
            {weather ? <WeatherIcon code={weather.code} /> : <CloudSun size={34} />}
          </div>
          <div className="overview-weather-temperature">
            <strong>
              {weather
                ? `${Math.round(weather.temperature)}°`
                : loading
                  ? "--°"
                  : "—"}
            </strong>
            <span>
              {weather
                ? weatherDescription(weather.code)
                : loading
                  ? "Loading current weather…"
                  : "Weather unavailable"}
            </span>
          </div>
          <div className="overview-weather-range">
            <span>H {weather ? `${Math.round(weather.high)}°` : "—"}</span>
            <span>L {weather ? `${Math.round(weather.low)}°` : "—"}</span>
          </div>
        </div>

        <div className="overview-weather-details">
          <span>
            <Thermometer size={14} />
            Feels {weather ? `${Math.round(weather.feelsLike)}°` : "—"}
          </span>
          <span>
            <Droplets size={14} />
            {weather ? `${Math.round(weather.humidity)}%` : "—"}
          </span>
          <span>
            <Wind size={14} />
            {weather ? `${Math.round(weather.wind)} km/h` : "—"}
          </span>
        </div>

        <div className="overview-weather-footer">
          <a
            href="https://open-meteo.com/"
            target="_blank"
            rel="noreferrer"
            className="overview-weather-attribution"
          >
            Weather data by Open-Meteo
          </a>
          <div className="overview-weather-actions">
            <button
              type="button"
              onClick={useMyLocation}
              disabled={locating}
              title="Use your current location"
            >
              <MapPin size={14} />
              {locating ? "Locating…" : "My location"}
            </button>
            <button
              type="button"
              onClick={() => void loadWeather()}
              disabled={loading}
              title="Refresh weather"
              aria-label="Refresh weather"
            >
              <RefreshCw
                size={14}
                className={loading ? "overview-spin" : ""}
              />
            </button>
          </div>
        </div>
        {error ? (
          <p className="overview-weather-error" role="status">
            {error}
          </p>
        ) : null}
      </article>
    </section>
  );
}
