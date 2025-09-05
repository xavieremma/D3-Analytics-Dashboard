export function drawForce(data, container){
    const cols = data.columns.map(function(c){ return c.trim(); });

    container.innerHTML = `
      <h1>PSM Force Graph</h1>
      <div style="display:flex; gap:10px; align-items:center; margin: 8px 6px 12px; flex-wrap: wrap;">
        <label>Source: <select id="srcField"></select></label>
        <label>Target: <select id="tgtField"></select></label>
        <label>Size: <select id="sizeField"><option value="">None</option></select></label>
      </div>
      <div style="position:relative">
        <svg width="100%" height="640"></svg>
        <div class="tooltip" id="fgTooltip"></div>
      </div>
    `;

    cols.forEach(function(c){
      container.querySelector('#srcField').append(new Option(c, c));
      container.querySelector('#tgtField').append(new Option(c, c));
      container.querySelector('#sizeField').append(new Option(c, c));
    });

    const svg     = d3.select(container).select('svg');
    const tooltip = d3.select(container).select('#fgTooltip');
    let sim;

    ['srcField','tgtField','sizeField'].forEach(function(id){
      container.querySelector('#'+id).addEventListener('change', updateGraph);
    });

    updateGraph();

    function updateGraph(){
      const src = container.querySelector('#srcField').value;
      const tgt = container.querySelector('#tgtField').value;
      const sz  = container.querySelector('#sizeField').value;

      const nodesMap = new Map(), links = [];
      data.forEach(function(r){
        const s = r[src], t = r[tgt];
        if (!s || !t) return;
        if (!nodesMap.has(s)) nodesMap.set(s, { id:s, size:0 });
        if (!nodesMap.has(t)) nodesMap.set(t, { id:t, size:0 });
        if (sz){
          const v = +r[sz] || 0;
          nodesMap.get(s).size += v;
          nodesMap.get(t).size += v;
        }
        links.push({ source:s, target:t });
      });

      renderForce(Array.from(nodesMap.values()), links);
    }

    function renderForce(nodes, links){
      const width  = (container.clientWidth || 800) - 12;
      const height = 640;

      svg.attr('viewBox', `0 0 ${width} ${height}`).selectAll('*').remove();

      const color     = d3.scaleOrdinal(d3.schemeSet3);
      const ext = d3.extent(nodes, function(d){ return d.size; });
      const sizeScale = d3.scaleSqrt().domain(ext[0] == null ? [0,1] : ext).range([6, 26]);

      const linkSel = svg.append('g')
        .selectAll('line')
        .data(links)
        .enter().append('line')
          .attr('stroke', '#3b4252')
          .attr('stroke-opacity', .8);

      const nodeG = svg.append('g');
      const nodeSel = nodeG.selectAll('circle')
        .data(nodes)
        .enter().append('circle')
          .attr('r', function(d){ return d.size ? sizeScale(d.size) : 8; })
          .attr('fill', function(d){ return color(d.id); })
          .attr('stroke', '#0e1015')
          .attr('stroke-width', .5)
          .on('mouseover', function(e,d){
            tooltip.style('display','block')
                   .html(`ID: <b>${d.id}</b>${d.size ? `<br/>Size: ${d.size}` : ''}`)
                   .style('left', (e.pageX + 8) + 'px')
                   .style('top',  (e.pageY + 8) + 'px');
          })
          .on('mousemove', function(e){
            tooltip.style('left', (e.pageX + 8) + 'px').style('top',  (e.pageY + 8) + 'px');
          })
          .on('mouseout', function(){ tooltip.style('display','none'); })
          .call(d3.drag()
            .on('start', function(e,d){ if (!e.active) sim.alphaTarget(0.3).restart(); d.fx=d.x; d.fy=d.y; })
            .on('drag',  function(e,d){ d.fx=e.x; d.fy=e.y; })
            .on('end',   function(e,d){ if (!e.active) sim.alphaTarget(0); d.fx=null; d.fy=null; })
          );

      const labelSel = nodeG.selectAll('text')
        .data(nodes)
        .enter().append('text')
          .attr('text-anchor','middle')
          .attr('dy','-1em')
          .style('fill', '#d7d9df')
          .style('font-size','11px')
          .text(function(d){ return d.id; });

      sim = d3.forceSimulation(nodes)
        .force('link', d3.forceLink(links).id(function(d){ return d.id; }).distance(100))
        .force('charge', d3.forceManyBody().strength(-70))
        .force('center', d3.forceCenter(width/2, height/2))
        .on('tick', function(){
          linkSel
            .attr('x1', function(d){ return d.source.x; }).attr('y1', function(d){ return d.source.y; })
            .attr('x2', function(d){ return d.target.x; }).attr('y2', function(d){ return d.target.y; });
          nodeSel
            .attr('cx', function(d){ return d.x; }).attr('cy', function(d){ return d.y; });
          labelSel
            .attr('x', function(d){ return d.x; }).attr('y', function(d){ return d.y - 12; });
        });
    }
  }