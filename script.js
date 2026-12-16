const FAVORITES_KEY = 'weather-favorites-v2';
const state = {
  city: null,
  favorites: loadFavorites(),
  effect: 'clouds',
  particles: [],
  requestId: 0,
  manualSearch: false
};

const el = {
  input: document.getElementById('cityInput'), btn: document.getElementById('searchBtn'), list: document.getElementById('suggestions'),
  temp: document.getElementById('temp'), city: document.getElementById('city'), icon: document.getElementById('icon'), condition: document.getElementById('condition'),
  high: document.getElementById('high'), low: document.getElementById('low'), feels: document.getElementById('feelsLike'), humidity: document.getElementById('humidity'),
  wind: document.getElementById('wind'), cloud: document.getElementById('cloud'), rain: document.getElementById('rain'), uv: document.getElementById('uv'),
  updated: document.getElementById('updated'), hourly: document.getElementById('hourly'), favorites: document.getElementById('favorites'), favoriteBtn: document.getElementById('favoriteBtn'),
  error: document.getElementById('errorMessage'), canvas: document.getElementById('fx'),
  airQuality: document.getElementById('airQuality'), airLabel: document.getElementById('airLabel'),
  sunrise: document.getElementById('sunrise'), sunset: document.getElementById('sunset'), pressure: document.getElementById('pressure')
};

const ctx = el.canvas.getContext('2d');
function loadFavorites() {
  try {
    const current = localStorage.getItem(FAVORITES_KEY);
    if (current) { const value = JSON.parse(current); return Array.isArray(value) ? value : []; }
    const legacy = JSON.parse(localStorage.getItem('fav') || '[]');
    return Array.isArray(legacy) ? legacy.map(item => typeof item === 'string' ? { name: item, latitude: null, longitude: null, country: '', admin1: '', timezone: 'auto' } : item) : [];
  }
  catch { return []; }
}

// Cidade digitada: sugestões respeitam a última consulta e usam coordenadas, não nomes ambíguos.
let debounceTimer;
el.input.addEventListener('input', () => {
  state.manualSearch = true;
  clearTimeout(debounceTimer);
  debounceTimer = setTimeout(fetchSuggestions, 260);
});
el.input.addEventListener('keydown', event => { if (event.key === 'Enter') searchCity(); });
el.btn.addEventListener('click', searchCity);
el.favoriteBtn.addEventListener('click', toggleFavorite);
document.addEventListener('click', event => { if (!event.target.closest('.search-wrap')) el.list.replaceChildren(); });

async function fetchSuggestions() {
  const query = el.input.value.trim();
  if (query.length < 2) { el.list.replaceChildren(); return; }
  try {
    const response = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=5&language=pt&format=json`);
    if (!response.ok) throw new Error('Não foi possível buscar cidades.');
    const data = await response.json();
    if (el.input.value.trim() !== query) return;
    el.list.replaceChildren();
    (data.results || []).forEach(place => {
      const button = document.createElement('button');
      button.type = 'button'; button.setAttribute('role', 'option');
      button.textContent = [place.name, place.admin1, place.country].filter(Boolean).filter((item, index, all) => all.indexOf(item) === index).join(', ');
      button.addEventListener('click', () => { state.manualSearch = true; el.input.value = place.name; el.list.replaceChildren(); getWeather(place); });
      el.list.append(button);
    });
    if (!data.results?.length) showError('Nenhuma cidade encontrada. Tente outro nome.');
  } catch { showError('Não foi possível buscar cidades agora. Confira sua conexão.'); }
}

async function searchCity() {
  state.manualSearch = true;
  const query = el.input.value.trim();
  if (!query) { showError('Digite o nome de uma cidade para buscar.'); el.input.focus(); return; }
  el.list.replaceChildren(); showError('');
  try {
    const response = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=1&language=pt&format=json`);
    if (!response.ok) throw new Error();
    const data = await response.json();
    if (!data.results?.length) { showError('Não encontramos essa cidade. Confira o nome e tente novamente.'); return; }
    getWeather(data.results[0]);
  } catch { showError('A busca falhou. Verifique sua conexão e tente de novo.'); }
}

async function getWeather(place) {
  const requestId = ++state.requestId;
  const city = { name: place.name, admin1: place.admin1 || '', country: place.country || '', latitude: place.latitude, longitude: place.longitude, timezone: place.timezone || 'auto' };
  state.city = city; el.city.textContent = city.name; el.condition.textContent = 'Atualizando a previsão…'; showError('');
  try {
    const params = new URLSearchParams({
      latitude: city.latitude, longitude: city.longitude, timezone: city.timezone,
      current: 'temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,cloud_cover,pressure_msl,wind_speed_10m,weather_code',
      hourly: 'temperature_2m,apparent_temperature,precipitation_probability,relative_humidity_2m,cloud_cover,weather_code,is_day',
      daily: 'weather_code,temperature_2m_max,temperature_2m_min,uv_index_max,sunrise,sunset', forecast_days: 7
    });
    const response = await fetch(`https://api.open-meteo.com/v1/forecast?${params}`);
    if (!response.ok) throw new Error('Não foi possível carregar a previsão agora.');
    const data = await response.json();
    if (requestId !== state.requestId) return;
    updateUI(data, city);
  } catch (error) { if (requestId === state.requestId) showError(error.message || 'Não foi possível carregar o clima. Confira sua conexão.'); }
}

function hourIndex(times, currentTime) {
  const exact = times.indexOf(currentTime);
  if (exact >= 0) return exact;
  const current = Date.parse(currentTime);
  if (!Number.isFinite(current)) return 0;
  let closest = 0, difference = Infinity;
  times.forEach((time, index) => { const delta = Math.abs(Date.parse(time) - current); if (delta < difference) { closest = index; difference = delta; } });
  return closest;
}

function updateUI(data, city) {
  const current = data.current, daily = data.daily, hourly = data.hourly;
  const index = hourIndex(hourly.time, current.time);
  const weather = weatherInfo(current.weather_code, current.is_day);
  el.city.textContent = city.name;
  el.condition.textContent = weather.label;
  el.icon.textContent = weather.icon;
  el.temp.textContent = `${Math.round(current.temperature_2m)}°`;
  el.high.textContent = `${Math.round(daily.temperature_2m_max[0])}°`;
  el.low.textContent = `${Math.round(daily.temperature_2m_min[0])}°`;
  el.feels.textContent = `${Math.round(current.apparent_temperature)}°`;
  el.wind.innerHTML = `${Math.round(current.wind_speed_10m)} <small>km/h</small>`;
  el.humidity.textContent = `${current.relative_humidity_2m}%`;
  el.cloud.textContent = `${current.cloud_cover}%`;
  el.rain.textContent = `${hourly.precipitation_probability[index] ?? 0}%`;
  el.uv.textContent = uvLabel(daily.uv_index_max[0]);
  el.sunrise.textContent = daily.sunrise[0]?.slice(11, 16) || '—';
  el.sunset.textContent = daily.sunset[0]?.slice(11, 16) || '—';
  el.pressure.innerHTML = `${Math.round(current.pressure_msl)} <small>hPa</small>`;
  const [year, month, day] = data.daily.time[0].split('-').map(Number);
  const localDate = new Date(Date.UTC(year, month - 1, day, 12));
  el.updated.textContent = `Atualizado às ${current.time.slice(11, 16)} · ${city.admin1 ? `${city.admin1}, ` : ''}${city.country}`;
  document.getElementById('todayLabel').textContent = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(localDate).toLocaleUpperCase('pt-BR');
  renderHourly(hourly, index, data.timezone);
  renderDaily(daily);
  fetchAirQuality(city, state.requestId);
  document.body.dataset.weather = weather.theme;
  state.effect = weather.effect;
  renderFavorites(); updateFavoriteButton(); showError('');
}

function weatherInfo(code, isDay) {
  if (code === 0) return { label: isDay ? 'Céu limpo e aberto' : 'Céu limpo nesta noite', icon: isDay ? '☀️' : '🌙', theme: isDay ? 'sun' : 'night', effect: isDay ? 'sun' : 'stars' };
  if ([1, 2].includes(code)) return { label: isDay ? 'Poucas nuvens no céu' : 'Nuvens leves nesta noite', icon: isDay ? '🌤️' : '☁️', theme: isDay ? 'sun' : 'night', effect: 'clouds' };
  if (code === 3) return { label: 'Céu nublado', icon: '☁️', theme: 'cloudy', effect: 'clouds' };
  if ([45, 48].includes(code)) return { label: 'Neblina e baixa visibilidade', icon: '🌫️', theme: 'cloudy', effect: 'clouds' };
  if ([51, 53, 55, 56, 57].includes(code)) return { label: 'Garoa', icon: '🌦️', theme: 'rain', effect: 'rain' };
  if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return { label: 'Chuva na região', icon: '🌧️', theme: 'rain', effect: 'rain' };
  if ([71, 73, 75, 77, 85, 86].includes(code)) return { label: 'Possibilidade de neve', icon: '❄️', theme: 'snow', effect: 'snow' };
  if ([95, 96, 99].includes(code)) return { label: 'Tempestade na região', icon: '⛈️', theme: 'rain', effect: 'storm' };
  return { label: 'Condições variáveis', icon: '⛅', theme: 'cloudy', effect: 'clouds' };
}

function uvLabel(value) { if (value == null) return '—'; if (value <= 2) return `${value} · baixo`; if (value <= 5) return `${value} · moderado`; if (value <= 7) return `${value} · alto`; if (value <= 10) return `${value} · muito alto`; return `${value} · extremo`; }

function renderHourly(hourly, start) {
  el.hourly.replaceChildren();
  for (let i = start; i < Math.min(start + 8, hourly.time.length); i++) {
    const card = document.createElement('article'); card.className = 'hour-card';
    const info = weatherInfo(hourly.weather_code[i], Boolean(hourly.is_day?.[i]));
    const time = hourly.time[i].slice(11, 16);
    card.innerHTML = `<span class="hour-time">${i === start ? 'Agora' : time}</span><span class="hour-icon" aria-label="${info.label}">${info.icon}</span><span class="hour-temp">${Math.round(hourly.temperature_2m[i])}°</span><p class="hour-rain">☂ ${hourly.precipitation_probability[i] ?? 0}%</p>`;
    el.hourly.append(card);
  }
}

function renderDaily(daily) {
  const target = document.getElementById('dailyForecast');
  target.replaceChildren();
  const lows = daily.temperature_2m_min.slice(0, 7), highs = daily.temperature_2m_max.slice(0, 7);
  const minTemp = Math.min(...lows), maxTemp = Math.max(...highs), span = Math.max(1, maxTemp - minTemp);
  daily.time.slice(0, 7).forEach((date, index) => {
    const [year, month, day] = date.split('-').map(Number);
    const dayDate = new Date(Date.UTC(year, month - 1, day, 12));
    const name = index === 0 ? 'Hoje' : new Intl.DateTimeFormat('pt-BR', { weekday: 'short', timeZone: 'UTC' }).format(dayDate).replace('.', '');
    const info = weatherInfo(daily.weather_code[index], true);
    const left = ((lows[index] - minTemp) / span) * 100;
    const width = Math.max(8, ((highs[index] - lows[index]) / span) * 100);
    const row = document.createElement('article');
    row.className = 'daily-row';
    row.setAttribute('aria-label', `${name}: ${Math.round(lows[index])} a ${Math.round(highs[index])} graus, ${info.label}`);
    row.innerHTML = `<span class="daily-name">${name}</span><span class="daily-icon" aria-hidden="true">${info.icon}</span><span class="daily-min">${Math.round(lows[index])}°</span><span class="daily-range"><i style="--range-start:${left}%;--range-width:${width}%"></i></span><span class="daily-max">${Math.round(highs[index])}°</span>`;
    target.append(row);
  });
}

async function fetchAirQuality(city, requestId) {
  el.airQuality.textContent = '…';
  el.airLabel.textContent = 'Buscando qualidade do ar';
  try {
    const params = new URLSearchParams({ latitude: city.latitude, longitude: city.longitude, current: 'european_aqi,pm2_5', timezone: city.timezone });
    const response = await fetch(`https://air-quality-api.open-meteo.com/v1/air-quality?${params}`);
    if (!response.ok) throw new Error();
    const data = await response.json();
    if (requestId !== state.requestId) return;
    const aqi = Math.round(data.current.european_aqi);
    const category = aqi <= 20 ? 'Boa' : aqi <= 40 ? 'Razoável' : aqi <= 60 ? 'Moderada' : aqi <= 80 ? 'Ruim' : 'Muito ruim';
    el.airQuality.textContent = `${aqi} · ${category}`;
    el.airLabel.textContent = `PM2.5: ${Math.round(data.current.pm2_5)} µg/m³`;
  } catch {
    if (requestId === state.requestId) { el.airQuality.textContent = '—'; el.airLabel.textContent = 'Indisponível agora'; }
  }
}

function toggleFavorite() {
  if (!state.city) { showError('Busque uma cidade antes de salvá-la.'); return; }
  const key = cityKey(state.city);
  const found = state.favorites.some(city => cityKey(city) === key);
  state.favorites = found ? state.favorites.filter(city => cityKey(city) !== key) : [...state.favorites, state.city];
  localStorage.setItem(FAVORITES_KEY, JSON.stringify(state.favorites));
  renderFavorites(); updateFavoriteButton();
}
function cityKey(city) { return Number.isFinite(city.latitude) && Number.isFinite(city.longitude) ? `${city.latitude.toFixed(3)},${city.longitude.toFixed(3)}` : city.name.toLocaleLowerCase('pt-BR'); }
function updateFavoriteButton() {
  const saved = state.city && state.favorites.some(city => cityKey(city) === cityKey(state.city));
  el.favoriteBtn.classList.toggle('is-saved', Boolean(saved)); el.favoriteBtn.textContent = saved ? '★' : '☆';
  el.favoriteBtn.setAttribute('aria-label', saved ? 'Remover cidade dos favoritos' : 'Salvar cidade favorita');
}
function renderFavorites() {
  el.favorites.replaceChildren();
  if (!state.favorites.length) { const note = document.createElement('p'); note.className = 'empty-state'; note.textContent = 'Salve uma cidade para encontrá-la aqui.'; el.favorites.append(note); return; }
  state.favorites.forEach(city => {
    const chip = document.createElement('div'); chip.className = 'favorite-chip';
    const open = document.createElement('button'); open.type = 'button'; open.className = 'favorite-open'; open.textContent = `☆ ${city.name}`; open.addEventListener('click', () => openFavorite(city));
    const remove = document.createElement('button'); remove.type = 'button'; remove.className = 'remove-favorite'; remove.textContent = '×'; remove.setAttribute('aria-label', `Remover ${city.name} dos favoritos`);
    remove.addEventListener('click', () => { state.favorites = state.favorites.filter(item => cityKey(item) !== cityKey(city)); localStorage.setItem(FAVORITES_KEY, JSON.stringify(state.favorites)); renderFavorites(); updateFavoriteButton(); });
    chip.append(open, remove); el.favorites.append(chip);
  });
}
async function openFavorite(city) {
  el.input.value = city.name;
  if (Number.isFinite(city.latitude) && Number.isFinite(city.longitude)) { getWeather(city); return; }
  try {
    const response = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city.name)}&count=1&language=pt&format=json`);
    if (!response.ok) throw new Error();
    const place = (await response.json()).results?.[0];
    if (!place) { showError(`Não encontramos ${city.name}. Você pode buscá-la pelo nome.`); return; }
    const resolved = { name: place.name, admin1: place.admin1 || '', country: place.country || '', latitude: place.latitude, longitude: place.longitude, timezone: place.timezone || 'auto' };
    state.favorites = state.favorites.map(item => item === city ? resolved : item);
    localStorage.setItem(FAVORITES_KEY, JSON.stringify(state.favorites));
    getWeather(resolved);
  } catch { showError(`Não foi possível localizar ${city.name}. Tente buscá-la pelo campo acima.`); }
}
function showError(message) { el.error.textContent = message; }

// Partículas discretas mudam com o clima. A animação é suspensa quando a aba fica oculta.
function resizeCanvas() {
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  el.canvas.width = Math.floor(innerWidth * ratio); el.canvas.height = Math.floor(innerHeight * ratio);
  el.canvas.style.width = `${innerWidth}px`; el.canvas.style.height = `${innerHeight}px`; ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  state.particles = Array.from({ length: Math.min(80, Math.floor(innerWidth / 14)) }, () => ({ x: Math.random() * innerWidth, y: Math.random() * innerHeight, speed: 1 + Math.random() * 3, size: 1 + Math.random() * 2 }));
}
function animate() {
  ctx.clearRect(0, 0, innerWidth, innerHeight);
  const effect = state.effect;
  if (effect === 'rain' || effect === 'storm') {
    ctx.strokeStyle = effect === 'storm' ? 'rgba(203,220,245,.24)' : 'rgba(190,220,240,.23)'; ctx.lineWidth = 1;
    state.particles.forEach(p => { ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - 2, p.y + 11); ctx.stroke(); p.y += p.speed * (effect === 'storm' ? 2.2 : 1.3); p.x -= .3; if (p.y > innerHeight) { p.y = -12; p.x = Math.random() * innerWidth; } });
  } else if (effect === 'sun' || effect === 'stars' || effect === 'snow') {
    state.particles.forEach(p => { ctx.beginPath(); ctx.arc(p.x, p.y, effect === 'snow' ? p.size + 1 : p.size, 0, Math.PI * 2); ctx.fillStyle = effect === 'stars' ? 'rgba(220,230,255,.38)' : effect === 'snow' ? 'rgba(232,246,255,.52)' : 'rgba(220,244,180,.33)'; ctx.fill(); p.y += effect === 'snow' ? p.speed * .45 : -.12; if (p.y > innerHeight) p.y = -4; if (p.y < -4) p.y = innerHeight; });
  }
  if (!document.hidden) requestAnimationFrame(animate);
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) requestAnimationFrame(animate); });
window.addEventListener('resize', resizeCanvas);
renderFavorites(); resizeCanvas(); requestAnimationFrame(animate);
if ('geolocation' in navigator) navigator.geolocation.getCurrentPosition(
  position => { if (!state.manualSearch && !state.city) getWeather({ name: 'Sua localização', latitude: position.coords.latitude, longitude: position.coords.longitude, country: '', timezone: 'auto' }); },
  () => { if (!state.manualSearch && !state.city) { el.city.textContent = 'Escolha uma cidade'; el.condition.textContent = 'Busque pelo nome ou permita acessar sua localização.'; } },
  { timeout: 8000, maximumAge: 600000 }
);
