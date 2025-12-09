// --- 1. SETUP GLOBE ---
const world = Globe()
    (document.getElementById('globeViz'))
    .globeImageUrl('//unpkg.com/three-globe/example/img/earth-blue-marble.jpg')
    .bumpImageUrl('//unpkg.com/three-globe/example/img/earth-topology.png')
    .backgroundImageUrl('//unpkg.com/three-globe/example/img/night-sky.png')
    .atmosphereColor('lightskyblue')
    .atmosphereAltitude(0.25);

// Auto-rotate slowly
world.controls().autoRotate = true;
world.controls().autoRotateSpeed = 0.5;

// --- 2. VARIABLES & LISTENERS ---
const searchBtn = document.getElementById("search-btn");
const cityInput = document.getElementById("city-input");

searchBtn.addEventListener("click", handleSearch);
cityInput.addEventListener("keypress", (e) => {
    if (e.key === 'Enter') handleSearch();
});

// --- 3. SEARCH & FLY ---
async function handleSearch() {
    // Trim removes accidental spaces at start/end
    const city = cityInput.value.trim();
    if (!city) return;

    try {
        console.log("Searching for:", city); // Debugging

        // A. Geocoding (Safe URL encoding for cities with spaces like "New York")
        const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=en&format=json`;

        const geoRes = await fetch(geoUrl);

        // Network Check
        if (!geoRes.ok) {
            throw new Error(`Geocoding API Error: ${geoRes.status}`);
        }

        const geoData = await geoRes.json();

        // City Not Found Check
        if (!geoData.results || geoData.results.length === 0) {
            alert("City not found! Please check the spelling.");
            return;
        }

        const { latitude, longitude, name, country_code } = geoData.results[0];

        // B. Fly Animation
        // 1.5 is altitude (zoom), 2000 is duration in ms
        world.pointOfView({ lat: latitude, lng: longitude, altitude: 1.5 }, 2000);
        world.controls().autoRotate = false;

        // Add Ring at location
        const markerData = [{ lat: latitude, lng: longitude }];
        world.ringsData(markerData)
            .ringColor(() => 'red')
            .ringMaxRadius(5)
            .ringPropagationSpeed(5)
            .ringRepeatPeriod(800);

        // C. Fetch Data
        fetchWeatherData(latitude, longitude, name, country_code);

    } catch (error) {
        // ERROR HANDLER: This will now tell you EXACTLY what is wrong
        console.error("Search failed:", error);
        alert("Search Failed: " + error.message);
    }
}

// --- 4. FETCH WEATHER ---
async function fetchWeatherData(lat, lon, name, country) {
    // Explicitly ask for temperature, humidity, wind, and weather code
    const weatherUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code&daily=temperature_2m_max,temperature_2m_min&timezone=auto`;
    const aqiUrl = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lon}&current=us_aqi`;

    try {
        const [weatherRes, aqiRes] = await Promise.all([
            fetch(weatherUrl),
            fetch(aqiUrl)
        ]);

        // Check if these requests failed
        if (!weatherRes.ok) throw new Error(`Weather API Error: ${weatherRes.status}`);
        if (!aqiRes.ok) throw new Error(`AQI API Error: ${aqiRes.status}`);

        const weatherData = await weatherRes.json();
        const aqiData = await aqiRes.json();

        updateUI(weatherData, aqiData, name, country);

    } catch (error) {
        console.error("Weather fetch error:", error);
        alert("Weather Data Error: " + error.message);
    }
}

// --- 5. UPDATE UI ---
function updateUI(weather, aqi, name, country) {
    const current = weather.current;

    // Text Updates
    document.getElementById("city-name").innerText = `${name}, ${country}`;
    document.getElementById("date").innerText = new Date().toDateString();

    // Data Updates
    document.getElementById("temp").innerText = Math.round(current.temperature_2m) + "°";
    document.getElementById("wind").innerText = current.wind_speed_10m + " km/h";
    document.getElementById("humidity").innerText = current.relative_humidity_2m + "%";

    // Icon Logic
    const wCode = current.weather_code;
    let desc = "Clear Sky";
    let icon = "01d";

    // Mapping WMO codes
    if (wCode > 3) { desc = "Cloudy"; icon = "03d"; }
    if (wCode >= 45 && wCode <= 48) { desc = "Foggy"; icon = "50d"; }
    if (wCode >= 51) { desc = "Rain"; icon = "10d"; }
    if (wCode >= 71) { desc = "Snow"; icon = "13d"; }
    if (wCode >= 95) { desc = "Storm"; icon = "11d"; }

    document.getElementById("desc").innerText = desc;
    document.getElementById("weather-icon").src = `https://openweathermap.org/img/wn/${icon}@2x.png`;

    // AQI Logic
    const aqiVal = aqi.current.us_aqi;
    const aqiStatus = document.getElementById("aqi-status");
    const aqiBox = document.getElementById("aqi-box");

    document.getElementById("aqi-val").innerText = aqiVal;

    let color = "white";
    let statusText = "Good";

    if (aqiVal > 50) { statusText = "Moderate"; color = "#f1c40f"; } // Yellow
    if (aqiVal > 100) { statusText = "Unhealthy"; color = "#e67e22"; } // Orange
    if (aqiVal > 150) { statusText = "Hazardous"; color = "#e74c3c"; } // Red

    aqiStatus.innerText = statusText;
    aqiBox.style.color = color;
    aqiBox.style.borderColor = color;

    // Show Card (Slide in)
    document.getElementById("weather-card").classList.add("active");
}