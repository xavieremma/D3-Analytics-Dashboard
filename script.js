let parsedData = null;

const fileInput   = document.getElementById('file-input');
const graphSelect = document.getElementById('graph-select');
const renderBtn   = document.getElementById('show-graph');
const emptyState  = document.getElementById('empty');

const containers = {
  sunburst: document.getElementById('sunburst'),
  force:    document.getElementById('force'),
  timeline: document.getElementById('timeline'),
  sankey:   document.getElementById('sankey'),
  radial:   document.getElementById('radial'),
};

fileInput.addEventListener('change', (e) => {
  const file = e.target.files && e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (evt) => {
    parsedData = d3.csvParse(evt.target.result);
    graphSelect.disabled = false;
    renderBtn.disabled = false;
    renderSelectedGraph();
  };
  reader.readAsText(file);
});

renderBtn.addEventListener('click', renderSelectedGraph);
graphSelect.addEventListener('change', () => parsedData && renderSelectedGraph());

function hideAll() {
  Object.values(containers).forEach((div) => {
    div.style.display = 'none';
    div.innerHTML = '';
  });
}

async function renderSelectedGraph() {
  if (!parsedData) return;

  hideAll();
  if (emptyState) emptyState.style.display = 'none';

  const choice = graphSelect.value || 'timeline';
  const container = containers[choice];
  container.style.display = 'block';

  try {
    if (choice === 'timeline') {
      const { drawTimeline } = await import('./charts/timeline.js');
      drawTimeline(parsedData, container);
    } else if (choice === 'sunburst') {
      const { drawSunburst } = await import('./charts/sunburst.js');
      drawSunburst(parsedData, container);
    } else if (choice === 'force') {
      const { drawForce } = await import('./charts/force.js');
      drawForce(parsedData, container);
    } else if (choice === 'radial') {
      const { drawRadialDendrogram } = await import('./charts/radial.js');
      drawRadialDendrogram(parsedData, container);
    } else if (choice === 'sankey') {
      const { drawSankeyDiagram } = await import('./charts/sankey.js');
      drawSankeyDiagram(parsedData, container);
    }
  } catch (err) {
    console.error('Module load failed:', err);
    container.innerHTML = `<div style="color:#f88">Failed to load chart: ${err.message}</div>`;
  }
}

document.addEventListener("DOMContentLoaded", () => {
    const themeSelect = document.getElementById("theme-select");
    const root = document.documentElement;
  
    let savedTheme = localStorage.getItem("theme");
    if (!savedTheme) {
      savedTheme = window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark" ; "PSM";
    }
  
    root.classList.remove("light", "dark", "PSM");
    root.classList.add(savedTheme);
    themeSelect.value = savedTheme;
  
    themeSelect.addEventListener("change", () => {
      const selectedTheme = themeSelect.value;
      root.classList.remove("light", "dark", "PSM");
      root.classList.add(selectedTheme);
      localStorage.setItem("theme", selectedTheme);
    });
  });
  
