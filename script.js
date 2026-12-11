const cityInput = document.getElementById("cityInput");
const searchBtn = document.getElementById("searchBtn");
const dashboardView = document.getElementById("dashboardView");
const extraView = document.getElementById("extraView");
const pageTitle = document.getElementById("pageTitle");

let tempChart = null;
let currentPlace = null;
let currentWeatherData = null;
let temperatureUnit = localStorage.getItem("weatherUnit") || "C";
let currentView = "dashboard";

const viewTitles = {
    dashboard: "Dashboard",
    maps: "Maps",
    charts: "Charts",
    saved: "Saved Locations",
    calendar: "Forecast Calendar",
    air: "Air Quality",
    settings: "Settings"
};

// TEMPERATURE CONVERSION

function toDisplayTemp(value) {
    const celsius = Number(value);

    return Math.round(
        temperatureUnit === "F"
            ? (celsius * 9 / 5) + 32
            : celsius
    );
}

function tempLabel(value) {
    return `${toDisplayTemp(value)}°${temperatureUnit}`;
}

// WEATHER ICONS

function getWeatherIcon(code) {
    if (code === 0) return "☀️";
    if (code <= 2) return "🌤️";
    if (code === 3) return "☁️";
    if (code <= 48) return "🌫️";
    if (code <= 67) return "🌧️";
    if (code <= 77) return "❄️";
    if (code <= 82) return "🌦️";
    if (code <= 86) return "🌨️";
    if (code >= 95) return "⛈️";

    return "🌤️";
}

// WEATHER DESCRIPTION

function getWeatherDescription(code) {
    const descriptions = {
        0: "Clear Sky",
        1: "Mainly Clear",
        2: "Partly Cloudy",
        3: "Overcast",
        45: "Fog",
        48: "Rime Fog",
        51: "Light Drizzle",
        53: "Moderate Drizzle",
        55: "Heavy Drizzle",
        61: "Slight Rain",
        63: "Moderate Rain",
        65: "Heavy Rain",
        71: "Slight Snow",
        73: "Moderate Snow",
        75: "Heavy Snow",
        80: "Rain Showers",
        81: "Moderate Showers",
        82: "Heavy Showers",
        95: "Thunderstorm",
        96: "Thunderstorm with Hail",
        99: "Heavy Thunderstorm"
    };

    return descriptions[code] || "Cloudy";
}

// ERROR MESSAGE

function showError(message) {
    document.getElementById("errorMessage").textContent = message;
}

// SEARCH WEATHER

async function searchWeather() {
    const city = cityInput.value.trim();

    if (!city) {
        showError("Please enter a location.");
        return;
    }

    await getWeather(city);
}

// MAIN WEATHER FUNCTION

async function getWeather(city) {
    showError("Searching location...");

    searchBtn.disabled = true;

    try {

        // GET LOCATION DETAILS

        const geoURL = new URL(
            "https://geocoding-api.open-meteo.com/v1/search"
        );

        geoURL.search = new URLSearchParams({
            name: city,
            count: "10",
            language: "en",
            format: "json"
        });

        const geoResponse = await fetch(geoURL);

        if (!geoResponse.ok) {
            throw new Error("Location service is unavailable.");
        }

        const geoData = await geoResponse.json();

        if (!geoData.results || geoData.results.length === 0) {
            throw new Error(
                "Location not found. Try another spelling or nearby city."
            );
        }

        // PREFER EXACT NAME MATCH

        const searchName = city.toLowerCase().trim();

        const place =
            geoData.results.find(item =>
                item.name.toLowerCase() === searchName
            ) || geoData.results[0];

        // GET WEATHER DATA

        showError("Loading weather...");

        const weatherURL = new URL(
            "https://api.open-meteo.com/v1/forecast"
        );

        weatherURL.search = new URLSearchParams({
            latitude: place.latitude,
            longitude: place.longitude,

            current:
                "temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,cloud_cover,wind_speed_10m",

            hourly:
                "temperature_2m,precipitation_probability",

            daily:
                "weather_code,temperature_2m_max,temperature_2m_min,uv_index_max,precipitation_probability_max",

            timezone: "auto",
            forecast_days: "5"
        });

        const weatherResponse = await fetch(weatherURL);

        const data = await weatherResponse.json();

        if (!weatherResponse.ok) {
            throw new Error(
                data.reason || "Weather server returned an error."
            );
        }

        currentPlace = place;
        currentWeatherData = data;

        displayCurrentWeather(place, data);
        displayHourlyForecast(data);
        displayForecast(data);
        displayChart(data);

        showError("");

        if (currentView === "maps") renderMaps();
        if (currentView === "charts") renderChartsView();
        if (currentView === "calendar") renderCalendar();
        if (currentView === "air") loadAirQuality();

    } catch (err) {

        console.error("Weather Error:", err);

        showError(
            err.message || "Unable to load weather. Please try again."
        );

    } finally {
        searchBtn.disabled = false;
    }
}

// LOCATION NAME

function getLocationDetails(place) {
    return [
        place.name,
        place.admin2,
        place.admin1,
        place.country
    ].filter(Boolean).filter(
        (value, index, array) =>
            array.findIndex(
                item => item.toLowerCase() === value.toLowerCase()
            ) === index
    ).join(", ");
}

// CURRENT WEATHER

function displayCurrentWeather(place, data) {

    const current = data.current;

    document.getElementById("cityName").innerHTML =
        `<i class="fa-solid fa-location-dot"></i> ${escapeHTML(place.name)}`;

    document.getElementById("location").textContent =
        getLocationDetails(place);

    document.getElementById("temperature").textContent =
        tempLabel(current.temperature_2m);

    document.getElementById("weatherIcon").textContent =
        getWeatherIcon(current.weather_code);

    document.getElementById("description").textContent =
        getWeatherDescription(current.weather_code);

    document.getElementById("feelsLike").textContent =
        tempLabel(current.apparent_temperature);

    document.getElementById("wind").textContent =
        `${current.wind_speed_10m} km/h`;

    document.getElementById("humidity").textContent =
        `${current.relative_humidity_2m}%`;

    document.getElementById("cloud").textContent =
        `${current.cloud_cover}%`;

    document.getElementById("rain").textContent =
        `${data.daily.precipitation_probability_max[0] ?? 0}%`;

    const uv = data.daily.uv_index_max[0] ?? 0;

    document.getElementById("uv").textContent =
        Number(uv).toFixed(1);

    let uvLevel = "Low";

    if (uv >= 3 && uv < 6) uvLevel = "Moderate";
    else if (uv >= 6 && uv < 8) uvLevel = "High";
    else if (uv >= 8 && uv < 11) uvLevel = "Very High";
    else if (uv >= 11) uvLevel = "Extreme";

    document.getElementById("uvLevel").textContent = uvLevel;

    const now = new Date();

    document.getElementById("date").textContent =
        now.toLocaleDateString("en-IN", {
            day: "numeric",
            month: "long",
            year: "numeric",
            timeZone: data.timezone
        });

    document.getElementById("time").textContent =
        now.toLocaleTimeString("en-IN", {
            hour: "2-digit",
            minute: "2-digit",
            timeZone: data.timezone
        });
}

// HOURLY FORECAST

function displayHourlyForecast(data) {

    const container = document.getElementById("hourlyForecast");

    container.innerHTML = "";

    const hourly = data.hourly;

    let startIndex = hourly.time.findIndex(
        time => time >= data.current.time
    );

    if (startIndex < 0) startIndex = 0;

    for (
        let i = startIndex;
        i < Math.min(startIndex + 6, hourly.time.length);
        i++
    ) {

        const hour = new Date(hourly.time[i]).toLocaleTimeString(
            "en-IN",
            { hour: "numeric", hour12: true }
        );

        const rain = hourly.precipitation_probability[i] ?? 0;

        const item = document.createElement("div");

        item.className = "hourly-item";

        item.innerHTML = `
            <p>${i === startIndex ? "Now" : hour}</p>
            <div class="icon">🌤️</div>
            <h4>${tempLabel(hourly.temperature_2m[i])}</h4>
            <p>${rain}% rain</p>
        `;

        container.appendChild(item);
    }
}

// FIVE DAY FORECAST

function displayForecast(data) {

    const container = document.getElementById("forecastList");

    container.innerHTML = "";

    data.daily.time.forEach((dayValue, i) => {

        const date = new Date(dayValue + "T12:00:00");

        const day = date.toLocaleDateString(
            "en-IN",
            { weekday: "long" }
        );

        const formattedDate = date.toLocaleDateString(
            "en-IN",
            { day: "numeric", month: "short" }
        );

        const item = document.createElement("div");

        item.className = "forecast-item";

        item.innerHTML = `
            <div>
                <div class="forecast-day">
                    ${i === 0 ? "Today" : day}
                </div>
                <div class="forecast-date">${formattedDate}</div>
            </div>

            <div class="forecast-icon">
                ${getWeatherIcon(data.daily.weather_code[i])}
            </div>

            <div class="forecast-temp">
                ${tempLabel(data.daily.temperature_2m_max[i])}
                /
                ${tempLabel(data.daily.temperature_2m_min[i])}
            </div>
        `;

        container.appendChild(item);
    });
}

// TEMPERATURE CHART

function displayChart(data) {

    if (typeof Chart === "undefined") return;

    const hourly = data.hourly;

    let startIndex = hourly.time.findIndex(
        time => time >= data.current.time
    );

    if (startIndex < 0) startIndex = 0;

    const labels = [];
    const temperatures = [];

    for (
        let i = startIndex;
        i < Math.min(startIndex + 8, hourly.time.length);
        i++
    ) {

        labels.push(
            new Date(hourly.time[i]).toLocaleTimeString(
                "en-IN",
                { hour: "numeric", hour12: true }
            )
        );

        temperatures.push(
            toDisplayTemp(hourly.temperature_2m[i])
        );
    }

    const ctx = document.getElementById("tempChart");

    if (!ctx) return;

    if (tempChart) tempChart.destroy();

    tempChart = new Chart(ctx, {
        type: "line",

        data: {
            labels,

            datasets: [{
                label: `Temperature (°${temperatureUnit})`,
                data: temperatures,
                borderColor: "#9270ff",
                backgroundColor: "rgba(146,112,255,.2)",
                fill: true,
                tension: 0.4,
                pointBackgroundColor: "#c5b5ff",
                pointRadius: 3
            }]
        },

        options: {
            responsive: true,
            maintainAspectRatio: false,

            plugins: {
                legend: { display: false }
            },

            scales: {
                x: {
                    ticks: { color: "#aaa8c9" },
                    grid: { color: "rgba(255,255,255,.05)" }
                },

                y: {
                    ticks: { color: "#aaa8c9" },
                    grid: { color: "rgba(255,255,255,.05)" }
                }
            }
        }
    });
}

// SIDEBAR NAVIGATION

function navigate(view) {

    if (!viewTitles[view]) return;

    currentView = view;

    document.querySelectorAll(".nav-link").forEach(link => {
        link.classList.toggle(
            "active",
            link.dataset.view === view
        );
    });

    pageTitle.textContent = viewTitles[view];

    dashboardView.hidden = view !== "dashboard";
    extraView.hidden = view === "dashboard";

    if (view === "dashboard") return;

    if (view === "maps") renderMaps();
    if (view === "charts") renderChartsView();
    if (view === "saved") renderSavedLocations();
    if (view === "calendar") renderCalendar();
    if (view === "air") renderAirView();
    if (view === "settings") renderSettings();
}

document.querySelectorAll(".nav-link,[data-view='dashboard']").forEach(link => {

    link.addEventListener("click", event => {

        event.preventDefault();

        navigate(link.dataset.view || "dashboard");
    });
});

document.querySelectorAll("[data-go]").forEach(button => {

    button.addEventListener("click", () => {
        navigate(button.dataset.go);
    });
});

// VIEW HEADER

function viewHeader(title, subtitle) {

    return `
        <div class="view-heading">
            <h2>${title}</h2>
            <p>${subtitle}</p>
        </div>
    `;
}

// MAPS

function renderMaps() {

    if (!currentPlace) {

        extraView.innerHTML =
            viewHeader("City Map", "Search for a location to view its map.") +
            `<div class="content-card empty-state">
                No location selected yet.
            </div>`;

        return;
    }

    const lat = Number(currentPlace.latitude);
    const lon = Number(currentPlace.longitude);
    const delta = 0.12;

    const bbox =
        `${lon - delta}%2C${lat - delta}%2C${lon + delta}%2C${lat + delta}`;

    extraView.innerHTML =

        viewHeader(
            `Map · ${escapeHTML(currentPlace.name)}`,
            "Explore the selected location."
        ) +

        `<div class="content-card">

            <h3>${escapeHTML(getLocationDetails(currentPlace))}</h3>

            <iframe
                class="map-frame"
                title="Location map"
                loading="lazy"
                src="https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${lat}%2C${lon}">
            </iframe>

            <p class="map-note">
                This is a geographic location map, not a live weather radar.
            </p>

        </div>`;
}

// CHARTS VIEW

function renderChartsView() {

    if (!currentWeatherData) {

        extraView.innerHTML =
            viewHeader("Weather Charts", "Search for a location to load charts.") +
            `<div class="content-card empty-state">
                No weather data available.
            </div>`;

        return;
    }

    const d = currentWeatherData.daily;

    const labels = d.time.map((v, i) =>
        i === 0
            ? "Today"
            : new Date(v + "T12:00:00").toLocaleDateString(
                "en-IN",
                { weekday: "short" }
            )
    );

    extraView.innerHTML =

        viewHeader(
            "Weather Analytics",
            `Five-day temperature outlook for ${escapeHTML(currentPlace.name)}.`
        ) +

        `<div class="content-card">
            <h3>Daily High & Low Temperature (°${temperatureUnit})</h3>
            <div style="height:330px">
                <canvas id="dailyChart"></canvas>
            </div>
        </div>`;

    const canvas = document.getElementById("dailyChart");

    new Chart(canvas, {

        type: "bar",

        data: {
            labels,

            datasets: [
                {
                    label: "High",
                    data: d.temperature_2m_max.map(toDisplayTemp),
                    backgroundColor: "rgba(255,157,104,.8)",
                    borderRadius: 6
                },

                {
                    label: "Low",
                    data: d.temperature_2m_min.map(toDisplayTemp),
                    backgroundColor: "rgba(116,151,255,.8)",
                    borderRadius: 6
                }
            ]
        },

        options: {
            responsive: true,
            maintainAspectRatio: false,

            plugins: {
                legend: {
                    labels: {
                        color: getComputedStyle(document.body)
                            .getPropertyValue("--text")
                    }
                }
            },

            scales: {
                x: {
                    ticks: { color: "#aaa8c9" },
                    grid: { display: false }
                },

                y: {
                    ticks: { color: "#aaa8c9" },
                    grid: { color: "rgba(255,255,255,.06)" }
                }
            }
        }
    });
}

// SAVED LOCATIONS

function getSavedLocations() {

    try {
        return JSON.parse(
            localStorage.getItem("savedWeatherCities") || "[]"
        );
    } catch {
        return [];
    }
}

function saveCurrentLocation() {

    if (!currentPlace) return;

    const list = getSavedLocations();

    if (!list.some(item =>
        item.name.toLowerCase() === currentPlace.name.toLowerCase() &&
        item.country === currentPlace.country
    )) {

        list.push({
            name: currentPlace.name,
            country: currentPlace.country
        });

        localStorage.setItem(
            "savedWeatherCities",
            JSON.stringify(list)
        );
    }

    renderSavedLocations();
}

function renderSavedLocations() {

    const list = getSavedLocations();

    extraView.innerHTML =

        viewHeader(
            "Saved Locations",
            "Keep your favourite locations here for quick access."
        ) +

        `<div class="content-card">

            <div class="setting-row">

                <div>
                    <strong>Current location</strong>
                    <p>
                        ${currentPlace
                            ? escapeHTML(getLocationDetails(currentPlace))
                            : "Search for a location first"}
                    </p>
                </div>

                <button
                    class="primary-btn"
                    id="saveCityBtn"
                    ${currentPlace ? "" : "disabled"}>

                    <i class="fa-solid fa-bookmark"></i>
                    Save location

                </button>

            </div>

            <div id="savedCityList" class="saved-list"></div>

        </div>`;

    document.getElementById("saveCityBtn")
        .addEventListener("click", saveCurrentLocation);

    const holder = document.getElementById("savedCityList");

    if (!list.length) {

        holder.innerHTML =
            `<div class="empty-state">
                No saved locations yet.
            </div>`;

        return;
    }

    holder.innerHTML = list.map((item, i) => `

        <div class="saved-row">

            <div>
                <strong>${escapeHTML(item.name)}</strong>
                <small>${escapeHTML(item.country || "")}</small>
            </div>

            <div class="row-actions">

                <button class="small-btn" data-load="${i}">
                    View weather
                </button>

                <button
                    class="small-btn danger-btn"
                    data-remove="${i}"
                    aria-label="Remove ${escapeHTML(item.name)}">

                    <i class="fa-solid fa-trash"></i>

                </button>

            </div>

        </div>

    `).join("");

    holder.querySelectorAll("[data-load]").forEach(btn => {

        btn.addEventListener("click", () => {

            const item = list[Number(btn.dataset.load)];

            cityInput.value = item.name;

            getWeather(item.name);

            navigate("dashboard");
        });
    });

    holder.querySelectorAll("[data-remove]").forEach(btn => {

        btn.addEventListener("click", () => {

            list.splice(Number(btn.dataset.remove), 1);

            localStorage.setItem(
                "savedWeatherCities",
                JSON.stringify(list)
            );

            renderSavedLocations();
        });
    });
}

// ESCAPE HTML

function escapeHTML(value) {

    return String(value).replace(/[&<>"']/g, ch => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    }[ch]));
}

// FORECAST CALENDAR

function renderCalendar() {

    if (!currentWeatherData) {

        extraView.innerHTML =
            viewHeader("5-Day Forecast Calendar", "Search for a location to see upcoming weather.") +
            `<div class="content-card empty-state">
                No forecast data available.
            </div>`;

        return;
    }

    const d = currentWeatherData.daily;

    const rows = d.time.map((v, i) => {

        const date = new Date(v + "T12:00:00");

        return `

            <div class="calendar-row">

                <div>
                    <strong>
                        ${date.toLocaleDateString("en-IN", { weekday: "long" })}
                    </strong>

                    <small>
                        ${date.toLocaleDateString("en-IN", {
                            day: "numeric",
                            month: "long"
                        })}
                    </small>
                </div>

                <div>
                    ${getWeatherIcon(d.weather_code[i])}
                    ${getWeatherDescription(d.weather_code[i])}
                </div>

                <strong>
                    ${tempLabel(d.temperature_2m_max[i])}
                    /
                    ${tempLabel(d.temperature_2m_min[i])}
                </strong>

                <small>
                    ${d.precipitation_probability_max[i] ?? 0}% rain
                </small>

            </div>

        `;
    }).join("");

    extraView.innerHTML =

        viewHeader(
            "Forecast Calendar",
            `Five-day outlook for ${escapeHTML(currentPlace.name)}.`
        ) +

        `<div class="content-card">
            <div class="calendar-list">${rows}</div>
        </div>`;
}

// AIR QUALITY VIEW

function renderAirView() {

    extraView.innerHTML =

        viewHeader(
            "Air Quality",
            "Current air quality readings for your selected location."
        ) +

        `<div class="content-card" id="airContent">

            ${currentPlace
                ? "<p>Loading air quality data...</p>"
                : "<p>Search for a location first.</p>"}

        </div>`;

    if (currentPlace) loadAirQuality();
}

// LOAD AIR QUALITY

async function loadAirQuality() {

    const target = document.getElementById("airContent");

    if (!currentPlace || !target) return;

    target.innerHTML = "<p>Loading air quality data...</p>";

    try {

        const url = new URL(
            "https://air-quality-api.open-meteo.com/v1/air-quality"
        );

        url.search = new URLSearchParams({

            latitude: currentPlace.latitude,
            longitude: currentPlace.longitude,

            current: "us_aqi,european_aqi,pm2_5,pm10",

            timezone: "auto"

        });

        const response = await fetch(url);

        const data = await response.json();

        if (!response.ok) {
            throw new Error(
                data.reason || "Air quality service is unavailable."
            );
        }

        const a = data.current || {};

        const aqi = a.us_aqi;

        let label = "Good";

        if (aqi > 50 && aqi <= 100) label = "Moderate";
        else if (aqi > 100 && aqi <= 150) label = "Unhealthy for sensitive groups";
        else if (aqi > 150 && aqi <= 200) label = "Unhealthy";
        else if (aqi > 200 && aqi <= 300) label = "Very Unhealthy";
        else if (aqi > 300) label = "Hazardous";

        target.innerHTML = `

            <h3>US Air Quality Index</h3>

            <div class="aqi-value">
                ${aqi ?? "N/A"}
            </div>

            <span class="aqi-status">${label}</span>

            <div class="stats-grid" style="margin-top:22px">

                <div class="stat-box">
                    <span>European AQI</span>
                    <strong>${a.european_aqi ?? "N/A"}</strong>
                </div>

                <div class="stat-box">
                    <span>PM2.5</span>
                    <strong>${a.pm2_5 ?? "N/A"} <small>µg/m³</small></strong>
                </div>

                <div class="stat-box">
                    <span>PM10</span>
                    <strong>${a.pm10 ?? "N/A"} <small>µg/m³</small></strong>
                </div>

            </div>

            <p style="margin-top:16px">
                Readings are provided by Open-Meteo.
                Air quality can vary across different parts of a city.
            </p>

        `;

    } catch (err) {

        target.innerHTML =
            `<p>Could not load air quality: ${escapeHTML(err.message)}</p>`;
    }
}

// SETTINGS

function renderSettings() {

    extraView.innerHTML =

        viewHeader(
            "Settings",
            "Choose how WeatherNow displays your information."
        ) +

        `<div class="content-card">

            <div class="setting-row">

                <div>
                    <strong>Temperature unit</strong>
                    <p>Choose Celsius or Fahrenheit.</p>
                </div>

                <div class="setting-controls">

                    <button class="small-btn" id="unitC">
                        °C Celsius
                    </button>

                    <button class="small-btn" id="unitF">
                        °F Fahrenheit
                    </button>

                </div>

            </div>

            <div class="setting-row">

                <div>
                    <strong>Default location</strong>
                    <p>Load this location when WeatherNow opens.</p>
                </div>

                <div class="setting-controls">

                    <input
                        class="setting-input"
                        id="defaultCityInput"
                        placeholder="e.g. Chennai">

                    <button class="primary-btn" id="saveDefaultCity">
                        Save
                    </button>

                </div>

            </div>

            <div class="setting-row">

                <div>
                    <strong>Appearance</strong>
                    <p>Switch between dark and light themes.</p>
                </div>

                <button class="small-btn" id="settingsThemeBtn">
                    Toggle theme
                </button>

            </div>

            <p id="settingsMessage" style="margin-top:12px"></p>

        </div>`;

    document.getElementById("unitC")
        .classList.toggle("active", temperatureUnit === "C");

    document.getElementById("unitF")
        .classList.toggle("active", temperatureUnit === "F");

    document.getElementById("unitC")
        .addEventListener("click", () => changeUnit("C"));

    document.getElementById("unitF")
        .addEventListener("click", () => changeUnit("F"));

    document.getElementById("saveDefaultCity")
        .addEventListener("click", () => {

            const city = document
                .getElementById("defaultCityInput")
                .value.trim();

            if (!city) {

                document.getElementById("settingsMessage")
                    .textContent = "Enter a location name first.";

                return;
            }

            localStorage.setItem("weatherDefaultCity", city);

            document.getElementById("settingsMessage")
                .textContent = `${city} saved as your default location.`;
        });

    document.getElementById("settingsThemeBtn")
        .addEventListener("click", toggleTheme);
}

// CHANGE TEMPERATURE UNIT

function changeUnit(unit) {

    temperatureUnit = unit;

    localStorage.setItem("weatherUnit", unit);

    if (currentWeatherData) {

        displayCurrentWeather(currentPlace, currentWeatherData);

        displayHourlyForecast(currentWeatherData);

        displayForecast(currentWeatherData);

        displayChart(currentWeatherData);
    }

    if (currentView === "charts") renderChartsView();

    if (currentView === "calendar") renderCalendar();

    if (currentView === "settings") renderSettings();
}

// DARK / LIGHT THEME

function toggleTheme() {

    document.body.classList.toggle("light-mode");

    const light = document.body.classList.contains("light-mode");

    localStorage.setItem(
        "weatherTheme",
        light ? "light" : "dark"
    );

    const icon = document.querySelector("#themeBtn i");

    if (icon) {
        icon.className = light
            ? "fa-solid fa-sun"
            : "fa-solid fa-moon";
    }
}

// EVENT LISTENERS

searchBtn.addEventListener("click", searchWeather);

cityInput.addEventListener("keydown", event => {

    if (event.key === "Enter") {
        searchWeather();
    }
});

document.getElementById("themeBtn")
    .addEventListener("click", toggleTheme);

// LOAD SAVED THEME

const savedTheme = localStorage.getItem("weatherTheme");

if (savedTheme === "light") {

    document.body.classList.add("light-mode");

    document.querySelector("#themeBtn i").className =
        "fa-solid fa-sun";
}

// LOAD DEFAULT LOCATION

getWeather(
    localStorage.getItem("weatherDefaultCity") || "Chennai"
);