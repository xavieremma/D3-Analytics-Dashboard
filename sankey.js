export function drawSankeyDiagram(data, container) {
  // UI scaffold
  container.innerHTML = `
    <h1>PSM PTD Sankey</h1>
    <div style="text-align:center; margin-bottom:10px;">
      <label>Source:
        <select id="sk-source"></select>
      </label>
      <label>Target:
        <select id="sk-target"></select>
      </label>
      <label>Value:
        <select id="sk-value"><option value="">(count rows)</option></select>
      </label>
      <button id="sk-build">Build</button>
    </div>
    <div id="sk-wrap" style="position:relative;">
      <svg id="sk-svg"></svg>
      <div id="sk-tip" style="
        position:absolute; display:none; pointer-events:none;
        background:rgba(255,255,255,0.95); border:1px solid #ccc;
        border-radius:4px; padding:6px 8px; font-size:12px;
        box-shadow:0 0 5px rgba(0,0,0,0.1);
      "></div>
    </div>
  `;

  // controls
  const headers = data.columns.map(c => c.trim());
  const srcSel  = container.querySelector('#sk-source');
  const tgtSel  = container.querySelector('#sk-target');
  const valSel  = container.querySelector('#sk-value');
  headers.forEach(h => {
    srcSel.append(new Option(h,h));
    tgtSel.append(new Option(h,h));
    valSel.append(new Option(h,h));
  });
  // sensible defaults
  if (headers[0]) srcSel.value = headers[0];
  if (headers[1]) tgtSel.value = headers[1];

  container.querySelector('#sk-build').addEventListener('click', render);
  render(); // initial draw

  function render() {
    const srcCol = srcSel.value;
    const tgtCol = tgtSel.value;
    const valCol = valSel.value;

    // normalize rows
    const rows = data.map(d => {
      const o = {};
      for (const k of Object.keys(d)) o[k.trim()] = (d[k] ?? '').toString().trim();
      return o;
    });

    // aggregate links (source,target) -> value
    const nodesSet = new Set();
    const linkMap = new Map();
    for (const r of rows) {
      const s = r[srcCol], t = r[tgtCol];
      if (!s || !t) continue;
      nodesSet.add(s); nodesSet.add(t);
      const add = valCol ? (+r[valCol] || 0) : 1;
      const key = s + '\u0000' + t;
      linkMap.set(key, (linkMap.get(key) || 0) + add);
    }

    const nodes = Array.from(nodesSet, name => ({ name }));
    const index = new Map(nodes.map((n,i) => [n.name, i]));
    const links = Array.from(linkMap, ([key, value]) => {
      const [s,t] = key.split('\u0000');
      return { source: index.get(s), target: index.get(t), value: value || 0 };
    });

    // dimensions
    const svgEl = container.querySelector('#sk-svg');
    const tip   = d3.select(container).select('#sk-tip');
    const outerW = Math.max(900, container.clientWidth || 900);
    const outerH = Math.max(420, Math.min(900, nodes.length * 18 + 120));
    const margin = { top: 20, right: 30, bottom: 20, left: 30 };
    const width  = outerW - margin.left - margin.right;
    const height = outerH - margin.top - margin.bottom;

    // clear / set svg
    const svg = d3.select(svgEl)
      .attr('width', '100%')
      .attr('height', outerH)
      .attr('viewBox', `0 0 ${outerW} ${outerH}`)
      .attr('preserveAspectRatio', 'xMidYMid meet');
    svg.selectAll('*').remove();

    const g = svg.append('g')
      .attr('transform', `translate(${margin.left},${margin.top})`);

    // guard: empty
    if (!nodes.length || !links.length) {
      g.append('text').attr('x', 10).attr('y', 20).text('No links to display.');
      return;
    }

    // sankey layout
    const sankey = d3.sankey()
      .nodeId(d => d.name)
      .nodeWidth(14)
      .nodePadding(12)
      .extent([[0, 0], [width, height]]);

    const graph = sankey({
      nodes: nodes.map(d => Object.assign({}, d)),
      links: links.map(d => Object.assign({}, d))
    });

    const color = d3.scaleOrdinal(d3.schemeCategory10)
      .domain(graph.nodes.map(n => n.name));

    // links
    const link = g.append('g')
      .attr('fill', 'none')
      .selectAll('path')
      .data(graph.links)
      .join('path')
        .attr('d', d3.sankeyLinkHorizontal())
        .attr('stroke', d => color(d.source.name))
        .attr('stroke-opacity', 0.35)
        .attr('stroke-width', d => Math.max(1, d.width))
        .on('mouseover', (e,d) => {
          tip.style('display','block')
             .html(`<strong>${d.source.name}</strong> → <strong>${d.target.name}</strong><br>Value: ${d.value.toLocaleString()}`)
             .style('left', (e.offsetX + margin.left + 12) + 'px')
             .style('top',  (e.offsetY + margin.top  + 12) + 'px');
        })
        .on('mousemove', (e) => {
          tip.style('left', (e.offsetX + margin.left + 12) + 'px')
             .style('top',  (e.offsetY + margin.top  + 12) + 'px');
        })
        .on('mouseout', () => tip.style('display','none'));

    // nodes
    const node = g.append('g')
      .selectAll('g')
      .data(graph.nodes)
      .join('g');

    node.append('rect')
      .attr('x', d => d.x0)
      .attr('y', d => d.y0)
      .attr('height', d => Math.max(1, d.y1 - d.y0))
      .attr('width', d => d.x1 - d.x0)
      .attr('fill', d => color(d.name))
      .attr('stroke', '#333')
      .attr('stroke-width', 0.5)
      .on('mouseover', (e,d) => {
        tip.style('display','block')
           .html(`<strong>${d.name}</strong><br>In: ${d3.sum(d.targetLinks, l=>l.value).toLocaleString()}<br>Out: ${d3.sum(d.sourceLinks, l=>l.value).toLocaleString()}`)
           .style('left', (e.offsetX + margin.left + 12) + 'px')
           .style('top',  (e.offsetY + margin.top  + 12) + 'px');
      })
      .on('mousemove', (e) => {
        tip.style('left', (e.offsetX + margin.left + 12) + 'px')
           .style('top',  (e.offsetY + margin.top  + 12) + 'px');
      })
      .on('mouseout', () => tip.style('display','none'));

    // labels
    node.append('text')
      .attr('x', d => d.x0 < width / 2 ? d.x1 + 6 : d.x0 - 6)
      .attr('y', d => (d.y0 + d.y1) / 2)
      .attr('dy', '0.35em')
      .attr('text-anchor', d => d.x0 < width / 2 ? 'start' : 'end')
      .style('font-size', '12px')
      .text(d => d.name);
  }
}
