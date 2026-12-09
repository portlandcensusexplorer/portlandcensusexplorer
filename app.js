const map = L.map("map").setView([45.515, -122.654], 12);

const lightLayer = L.tileLayer(
  "https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png",
  {
    attribution: "&copy; OpenStreetMap contributors &copy; CARTO",
    subdomains: "abcd",
    maxZoom: 19
  }
);

const satelliteLayer = L.tileLayer(
  "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
  {
    attribution: "Tiles &copy; Esri &mdash; Source: Esri, Maxar, Earthstar Geographics",
    maxZoom: 19
  }
).addTo(map);

L.control.layers(
  { "Satellite": satelliteLayer, "Light Map": lightLayer },
  null,
  { position: "topright" }
).addTo(map);

let geojsonLayer;
let selectedLayer = null;
let currentMetric = "homeownership_rate";

function getColor(val) {
  if (val === null || val === undefined || isNaN(val)) return "#dcdcdc";
  return val > 75 ? "#084081" :
         val > 60 ? "#0868ac" :
         val > 45 ? "#2b8cbe" :
         val > 30 ? "#4eb3d3" :
         val > 15 ? "#7bccc4" :
                    "#ccebc5";
}

function styleFeature(feature) {
  const val = feature.properties[currentMetric];
  return {
    fillColor: getColor(val),
    weight: 1.5,
    opacity: 1,
    color: "#ffffff",
    fillOpacity: 0.62
  };
}

function renderBar(label, pct) {
  if (pct === null || pct === undefined || isNaN(pct)) return "";
  const safePct = Math.min(100, Math.max(0, Number(pct).toFixed(1)));
  return `
    <div class="bar-row">
      <div class="bar-label">
        <span>${label}</span>
        <strong>${safePct}%</strong>
      </div>
      <div class="bar-track">
        <div class="bar-fill" style="width: ${safePct}%;"></div>
      </div>
    </div>
  `;
}

function updateSidebar(props) {
  const panel = document.getElementById("info-panel");
  if (!panel) return;
  const name = props.neighborhood || "Unknown Neighborhood";

  if (!props.total_households) {
    panel.innerHTML = `
      <div class="nbhd-title">${name}</div>
      <p class="placeholder-text">
        No 1920 census data available for this boundary.
      </p>
    `;
    return;
  }

  const ownership = Number(props.homeownership_rate).toFixed(1);
  const renterRate = (100 - Number(props.homeownership_rate)).toFixed(1);
  const popText = props.total_pop
    ? Number(props.total_pop).toLocaleString()
    : "—";
  const lfText = props.labor_force_pop
    ? Number(props.labor_force_pop).toLocaleString()
    : "—";

  panel.innerHTML = `
    <div class="nbhd-title">
      ${name}
      <span style="font-weight:400; font-size:1rem; color:#666;">(1920)</span>
    </div>
    <div class="stat-grid">
      <div class="stat-card">
        <div class="label">Homeownership</div>
        <div class="value">${ownership}%</div>
      </div>
      <div class="stat-card">
        <div class="label">Renter Rate</div>
        <div class="value">${renterRate}%</div>
      </div>
      <div class="stat-card">
        <div class="label">Households</div>
        <div class="value">${Number(props.total_households).toLocaleString()}</div>
      </div>
      <div class="stat-card">
        <div class="label">Population</div>
        <div class="value">${popText}</div>
      </div>
    </div>

    <div class="section-heading">Racial Composition</div>
    ${renderBar("White", props.pct_white)}
    ${renderBar("Black", props.pct_black)}
    ${renderBar("Japanese", props.pct_japanese)}
    ${renderBar("Chinese", props.pct_chinese)}

    <div class="section-heading">Nativity &amp; Immigrant Stock</div>
    ${renderBar("U.S.-Born Parentage", props.pct_both_parents_us)}
    ${renderBar("Foreign-Born Parentage", props.pct_both_parents_foreign)}
    ${renderBar("Mixed Parentage", props.pct_mixed_parentage)}

    <div class="section-heading">Top 5 Foreign Ancestries</div>
    <p style="font-size:0.88rem; line-height:1.5; color:#333; background:#fff; padding:10px; border:1px solid #ddd; border-radius:6px;">
      ${props.top_5_foreign_ancestries || "—"}
    </p>

    <div class="section-heading">Occupations (Labor Force: ${lfText})</div>
    ${renderBar("Craftsmen / Skilled Trade", props.pct_craftsmen)}
    ${renderBar("Laborers", props.pct_laborer)}
    ${renderBar("Managers / Proprietors", props.pct_managers)}
    ${renderBar("Professionals", props.pct_professional)}
    ${renderBar("Service Workers", props.pct_service)}
  `;
}

function onEachFeature(feature, layer) {
  const name = feature.properties.neighborhood || "";
  layer.bindTooltip(name, { sticky: true });
  layer.on({
    mouseover: (e) => {
      const target = e.target;
      if (target !== selectedLayer) {
        target.setStyle({ weight: 2.5, color: "#ffd700", fillOpacity: 0.78 });
      }
    },
    mouseout: (e) => {
      if (e.target !== selectedLayer) {
        geojsonLayer.resetStyle(e.target);
      }
    },
    click: (e) => {
      if (selectedLayer) {
        geojsonLayer.resetStyle(selectedLayer);
      }
      selectedLayer = e.target;
      selectedLayer.setStyle({ weight: 3, color: "#ff4444", fillOpacity: 0.78 });
      selectedLayer.bringToFront();
      updateSidebar(feature.properties);
    }
  });
}

fetch("portland_1920.geojson")
  .then((res) => {
    if (res.ok) return res.json();
    return fetch("Portland_1920.geojson").then((r) => r.json());
  })
  .then((data) => {
    geojsonLayer = L.geoJSON(data, {
      style: styleFeature,
      onEachFeature: onEachFeature
    }).addTo(map);
  })
  .catch((err) => {
    console.error("Error loading GeoJSON:", err);
    const panel = document.getElementById("info-panel");
    if (panel) {
      panel.innerHTML =
        '<p style="color:#b91c1c;">Could not load GeoJSON file.</p>';
    }
  });

const metricSelect = document.getElementById("metric-select");
if (metricSelect) {
  metricSelect.addEventListener("change", (e) => {
    currentMetric = e.target.value;
    if (geojsonLayer) {
      geojsonLayer.setStyle(styleFeature);
    }
  });
}

const legend = L.control({ position: "bottomright" });
legend.onAdd = function () {
  const div = L.DomUtil.create("div", "legend");
  const grades = [0, 15, 30, 45, 60, 75];
  div.innerHTML = "<strong>Percentage (%)</strong><br>";
  for (let i = 0; i < grades.length; i++) {
    const next = grades[i + 1] ? "&ndash;" + grades[i + 1] + "%<br>" : "%+";
    div.innerHTML +=
      '<i style="background:' + getColor(grades[i] + 1) + '"></i> ' +
      grades[i] + next;
  }
  div.innerHTML += '<br><i style="background:#dcdcdc"></i> No 1920 Data';
  return div;
};
legend.addTo(map);
