// The only two network calls in the app.
import { parseForecast } from './core.js';

const FORECAST = 'https://api.open-meteo.com/v1/forecast';
const GEOCODE = 'https://geocoding-api.open-meteo.com/v1/search';

async function getJson(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(9000), referrerPolicy: 'no-referrer', credentials: 'omit' });
  if (!res.ok) throw new Error(`Reply ${res.status}`);
  return res.json();
}

export async function loadForecast({ lat, lon }) {
  const query = new URLSearchParams({
    latitude: lat.toFixed(2), longitude: lon.toFixed(2),
    hourly: 'temperature_2m,apparent_temperature',
    timeformat: 'unixtime', timezone: 'auto', forecast_days: '8',
  });
  return parseForecast(await getJson(`${FORECAST}?${query}`));
}

export async function searchPlaces(text) {
  const query = new URLSearchParams({ name: text, count: '5', language: 'en', format: 'json' });
  const data = await getJson(`${GEOCODE}?${query}`);
  return (data.results ?? []).map((r) => ({
    name: [r.name, r.admin1, r.country].filter(Boolean).join(', '),
    lat: r.latitude, lon: r.longitude, tz: r.timezone,
  }));
}
