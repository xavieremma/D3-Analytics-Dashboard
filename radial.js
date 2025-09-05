export function drawRadialDendrogram(data, container){
    container.innerHTML = `
      <h1>PSM Radial Dendrogram</h1>
      <div style="display:flex; gap:10px; align-items:center; flex-wrap:wrap; margin: 8px 6px 12px;">
        ${[1,2,3,4].map(i => `
          <label>Level ${i}: <select id="rd-level-${i}"></select></label>
        `).join('')}
        <button id="rd-build" class="btn-primary">Build</button>
      </div>
      <div id="rd-chart" style="position:relative;">
        <svg id="rd-svg"></svg>
        <div id="rd-tip" class="tooltip" style="display:none"></div>
      </div>
    `;

    const svgEl = container.querySelector('#rd-svg');
    const tip   = d3.select(container).select('#rd-tip');

    const headers = data.columns.map(function(c){ return c.trim(); });
    [1,2,3,4].forEach(function(i){
      const sel = container.querySelector('#rd-level-'+i);
      headers.forEach(function(h){ sel.append(new Option(h, h)); });
      if (headers[i-1]) sel.value = headers[i-1];
    });

    container.querySelector('#rd-build').addEventListener('click', render);
    render();

    function buildHierarchy(rows, fields){
      const tree = { name:'root', children:[] };
      rows.forEach(function(r){
        const path = fields.map(function(f){ return (r[f] || '').toString().trim(); }).filter(Boolean);
        if (!path.length) return;
        let node = tree;
        path.forEach(function(name){
          let child = node.children.find(function(c){ return c.name === name; });
          if (!child){ child = { name, children:[] }; node.children.push(child); }
          node = child;
        });
      });
      return tree;
    }

    function render(){
      const fields = [1,2,3,4].map(function(i){ return container.querySelector('#rd-level-'+i).value; }).filter(Boolean);

      const rows = data.map(function(d){
        const obj = {};
        for (const k in d) if (Object.prototype.hasOwnProperty.call(d,k)) {
          obj[k.trim()] = (d[k] == null ? '' : String(d[k])).trim();
        }
        return obj;
      });

      const treeData = buildHierarchy(rows, fields);
      const root = d3.hierarchy(treeData);

      const width  = Math.max(900, container.clientWidth || 900);
      const height = width;
      const radius = (Math.min(width, height)/2) - 30;

      const cluster = d3.cluster().size([2*Math.PI, radius]);
      root.sum(function(d){ return (d.children && d.children.length) ? 0 : 1; });
      cluster(root);

      const link = d3.linkRadial().angle(function(d){ return d.x; }).radius(function(d){ return d.y; });

      const svg = d3.select(svgEl)
        .attr('width', '100%')
        .attr('height', height)
        .attr('viewBox', `0 0 ${width} ${height}`)
        .attr('preserveAspectRatio', 'xMidYMid meet');

      svg.selectAll('*').remove();

      const g = svg.append('g').attr('transform', `translate(${width/2},${height/2})`);

      g.append('g')
        .attr('fill','none').attr('stroke','#3a4150').attr('stroke-opacity',0.85).attr('stroke-width',1)
        .selectAll('path')
        .data(root.links())
        .join('path')
        .attr('d', link);

      const node = g.append('g')
        .selectAll('g')
        .data(root.descendants())
        .join('g')
          .attr('transform', function(d){
            return `rotate(${(d.x * 180 / Math.PI) - 90}) translate(${d.y},0)`;
          });

      node.append('circle')
        .attr('r', function(d){ return d.depth === 0 ? 2.5 : 2; })
        .attr('fill', function(d){ return d.children ? '#7b82a0' : '#cfd3db'; })
        .on('mouseover', function(e,d){
          tip.style('display','block')
             .html(d.ancestors().reverse().map(function(a){ return a.data.name; }).filter(Boolean).join(' → '))
             .style('left', (e.offsetX + 12) + 'px')
             .style('top',  (e.offsetY + 12) + 'px');
        })
        .on('mousemove', function(e){
          tip.style('left', (e.offsetX + 12) + 'px').style('top',  (e.offsetY + 12) + 'px');
        })
        .on('mouseout', function(){ tip.style('display','none'); });

      node.append('text')
        .attr('dy','0.31em')
        .attr('x', function(d){ return d.x < Math.PI ? 6 : -6; })
        .attr('text-anchor', function(d){ return d.x < Math.PI ? 'start' : 'end'; })
        .attr('transform', function(d){ return d.x >= Math.PI ? 'rotate(180)' : null; })
        .text(function(d){ return d.data.name; })
        .style('font-size','11px')
        .style('fill','#d7d9df')
        .style('pointer-events','none');
    }
  }