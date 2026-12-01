import { NextResponse, type NextRequest } from "next/server";

type OpenMeteoResponse = {
  current?: {
    temperature_2m?: number;
    apparent_temperature?: number;
    relative_humidity_2m?: number;
    weather_code?: number;
    wind_speed_10m?: number;
    is_day?: number;
  };
  daily?: {
    temperature_2m_max?: number[];
    temperature_2m_min?: number[];
  };
};

function readCoordinate(value: string | null, min: number, max: number) {
  if (value === null || value.trim() === "") return null;

  const number = Number(value);
  return Number.isFinite(number) && number >= min && number <= max
    ? number
    : null;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

export async function GET(request: NextRequest) {
  const latitude = readCoordinate(
    request.nextUrl.searchParams.get("latitude"),
    -90,
    90
  );
  const longitude = readCoordinate(
    request.nextUrl.searchParams.get("longitude"),
    -180,
    180
  );

  if (latitude === null || longitude === null) {
    return NextResponse.json(
      { error: "A valid latitude and longitude are required." },
      { status: 400 }
    );
  }

  const params = new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
    current:
      "temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,is_day",
    daily: "temperature_2m_max,temperature_2m_min",
    timezone: "auto",
    forecast_days: "1",
  });

  try {
    const response = await fetch(
      `https://api.open-meteo.com/v1/forecast?${params.toString()}`,
      {
        // Cache each coordinate pair for 30 minutes to avoid repeated provider calls.
        next: { revalidate: 1800 },
      }
    );

    if (!response.ok) {
      return NextResponse.json(
        { error: "The weather provider is temporarily unavailable." },
        { status: 502 }
      );
    }

    const data = (await response.json()) as OpenMeteoResponse;
    const current = data.current;
    const high = data.daily?.temperature_2m_max?.[0];
    const low = data.daily?.temperature_2m_min?.[0];

    if (
      !current ||
      !isFiniteNumber(current.temperature_2m) ||
      !isFiniteNumber(current.apparent_temperature) ||
      !isFiniteNumber(current.relative_humidity_2m) ||
      !isFiniteNumber(current.weather_code) ||
      !isFiniteNumber(current.wind_speed_10m) ||
      !isFiniteNumber(high) ||
      !isFiniteNumber(low)
    ) {
      return NextResponse.json(
        { error: "The weather provider returned incomplete data." },
        { status: 502 }
      );
    }

    return NextResponse.json({
      temperature: current.temperature_2m,
      feelsLike: current.apparent_temperature,
      humidity: current.relative_humidity_2m,
      wind: current.wind_speed_10m,
      code: current.weather_code,
      isDay: current.is_day === 0 ? 0 : 1,
      high,
      low,
    });
  } catch {
    return NextResponse.json(
      { error: "Unable to reach the weather provider. Please try again." },
      { status: 502 }
    );
  }
}
