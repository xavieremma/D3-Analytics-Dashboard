export function drawSunburst(data, container) {
    container.innerHTML = `
      <h1><strong>PSM Sunburst</strong></h1>
      <div id="search">
        <input id="serialInput" type="text" placeholder="Search serial number…"/>
        <button id="serialBtn" class="btn-primary">Search</button>
      </div>
      <div id="dropdowns">
        ${[1,2,3,4].map(i => `
          <div class="filter-block">
            <label for="dropdownCircle${i}">Ring ${i} Field</label>
            <select id="dropdownCircle${i}"></select>
            <button class="filter-toggle" data-target="filterMenu${i}">Filter ▾</button>
            <div class="filter-menu" id="filterMenu${i}"></div>
          </div>
        `).join('')}
      </div>
      <div id="chart">
        <div id="tooltip" class="tooltip"></div>
        <svg viewBox="0 0 932 932" preserveAspectRatio="xMidYMid meet" style="width:100%; height:auto; display:block"></svg>
      </div>
    `;

    const width = 932, radius = width/2;
    const svg = d3.select(container).select('svg');
    const tooltip = d3.select(container).select('#tooltip');
    const g = svg.append('g').attr('transform', `translate(${radius},${radius})`);

    const rawData = data.map(function(d){
      const clean = {};
      for (const k in d) if (Object.prototype.hasOwnProperty.call(d,k)) {
        clean[k.trim()] = (d[k] == null ? '' : String(d[k])).trim();
      }
      return clean;
    });

    const filters = { 1:new Set(), 2:new Set(), 3:new Set(), 4:new Set() };

    function buildHierarchy(rows, fields){
      const tree = { name:'root', children:[] };
      rows.forEach(function(r){
        const path = fields.map(function(f){ return r[f] || ''; }).filter(Boolean);
        if (!path.length) return;
        let node = tree;
        path.forEach(function(name, idx){
          let child = node.children.find(function(c){ return c.name === name; });
          if (!child){ child = { name, children: [] }; node.children.push(child); }
          node = child;
          if (idx === path.length - 1) node.value = (node.value || 0) + 1;
        });
      });
      return tree;
    }
    function partition(obj){
      const rootNode = d3.hierarchy(obj).sum(function(d){ return d.value; }).sort(function(a,b){ return b.value - a.value; });
      return d3.partition().size([2*Math.PI, rootNode.height+1])(rootNode);
    }

    let root, ringThickness, maxDepth, slices, centerG;

    function updateChart(treeData){
      g.selectAll('*').remove();
      root = partition(treeData);
      maxDepth = root.height;
      root.each(function(d){ d.current = d; });
      ringThickness = radius/(maxDepth+1);

      const arc = d3.arc()
        .startAngle(function(d){ return d.x0; }).endAngle(function(d){ return d.x1; })
        .innerRadius(function(d){ return d.y0*ringThickness; })
        .outerRadius(function(d){ return d.y1*ringThickness - 1; });

      const color = d3.scaleOrdinal(d3.schemeTableau10);

      centerG = g.append('g').attr('class','center-group');
      centerG.append('text').attr('class','center-text').attr('y',-10).attr('id','center-title');
      centerG.append('text').attr('class','center-text').attr('y', 14).attr('id','center-value');

      slices = g.append('g').selectAll('path')
        .data(root.descendants().slice(1))
        .join('path')
          .attr('class','slice')
          .attr('fill', function(d){
            if (d.depth === maxDepth) return color(d.data.name);
            let p = d; while (p.depth > 1) p = p.parent;
            return color(p.data.name);
          })
          .attr('d', function(d){ return arc(d.current); })
          .on('mouseover', function(e,d){
            const path = d.ancestors().reverse().map(function(n){ return n.data.name; }).join(' → ');
            tooltip.html(`<strong>${path}</strong><br/>Count: ${d.value}`)
                   .style('display','block')
                   .style('left', (e.pageX + 10) + 'px')
                   .style('top',  (e.pageY + 10) + 'px');
          })
          .on('mousemove', function(e){
            tooltip.style('left', (e.pageX + 10) + 'px').style('top',  (e.pageY + 10) + 'px');
          })
          .on('mouseout', function(){ tooltip.style('display','none'); })
          .on('click', function(_,d){ selectSlice(d); });

      g.append('g').attr('pointer-events','none').attr('text-anchor','middle')
        .selectAll('text')
        .data(root.descendants().filter(function(d){ return d.depth>0 && ((d.depth===maxDepth)||((d.current.x1-d.current.x0)*radius>15)); }))
        .join('text')
          .attr('dy','0.35em')
          .attr('transform', function(d){ return labelTransform(d.current); })
          .text(function(d){ return d.data.name; });

      selectSlice(root);
    }

    function labelTransform(d){
      const x = (d.x0 + d.x1)/2 * 180/Math.PI;
      const y = (d.y0 + d.y1)/2 * ringThickness;
      return `rotate(${x-90}) translate(${y},0) rotate(${x<180?0:180})`;
    }

    function selectSlice(d){
      const name = d.depth>0 ? d.data.name : 'Total';
      const pct = root.value ? ((d.value/root.value)*100).toFixed(1)+'%' : '0%';
      centerG.select('#center-title').text(name);
      centerG.select('#center-value').text(pct + ' of total');

      if (d === root){
        slices.classed('faded', false);
      } else {
        const chain = new Set(d.ancestors());
        slices.classed('faded', function(node){ return !chain.has(node); });
      }
    }

    function getSelectedFields(){
      return [1,2,3,4].map(function(i){
        const el = container.querySelector('#dropdownCircle'+i);
        return el ? el.value : '';
      }).filter(Boolean);
    }
    function getFilteredRows(){
      return rawData.filter(function(r){
        return [1,2,3,4].every(function(i){
          const sel = container.querySelector('#dropdownCircle'+i);
          const field = sel ? sel.value : '';
          if (!field) return true;
          return filters[i].size === 0 || filters[i].has(r[field]);
        });
      });
    }
    function updateFiltered(){
      const fields = getSelectedFields();
      if (fields.length === 0){ g.selectAll('*').remove(); return; }
      const rows = getFilteredRows();
      updateChart(buildHierarchy(rows, fields));
    }

    const headers = data.columns.map(function(c){ return c.trim(); }).sort(function(a,b){ return a.localeCompare(b); });
    [1,2,3,4].forEach(function(i){
      const sel  = container.querySelector('#dropdownCircle'+i);
      const menu = container.querySelector('#filterMenu'+i);
      headers.forEach(function(h){ sel.append(new Option(h, h)); });
      sel.value = headers[i-1] || headers[0] || '';

      sel.addEventListener('change', function (){
        const col = sel.value;
        const distinct = Array.from(new Set(rawData.map(function(r){ return r[col]; }))).filter(Boolean).sort(function(a,b){ return a.localeCompare(b); });
        filters[i] = new Set(distinct);

        menu.innerHTML = `
          <div class="select-all-container" style="margin-bottom:8px; border-bottom:1px solid var(--border); padding-bottom:6px;">
            <input type="checkbox" id="selectAll${i}" checked>
            <label for="selectAll${i}" style="font-size:12px;"><strong>Select All</strong></label>
          </div>
        `;
        distinct.forEach(function(v){
          const id = `chk${i}_${v.replace(/\W/g,'')}`;
          menu.innerHTML += `
            <div style="display:flex; gap:8px; align-items:center; padding:4px 0;">
              <input type="checkbox" id="${id}" value="${v}" checked>
              <label for="${id}" style="font-size:12px;">${v}</label>
            </div>`;
        });

        menu.querySelector('#selectAll'+i).addEventListener('change', function (evt){
          const check = evt.target.checked;
          const boxes = menu.querySelectorAll('input[type="checkbox"]');
          boxes.forEach(function(cb){
            cb.checked = check;
            if (cb !== evt.target){
              if (check) { filters[i].add(cb.value); }
              else { filters[i].delete(cb.value); }
            }
          });
          updateFiltered();
        });

        menu.querySelectorAll('input[type="checkbox"]:not(#selectAll'+i+')').forEach(function(cb){
          cb.addEventListener('change', function (evt){
            const val = evt.target.value;
            if (evt.target.checked) filters[i].add(val); else filters[i].delete(val);

            if (!evt.target.checked) menu.querySelector('#selectAll'+i).checked = false;
            const allChecked = Array.from(menu.querySelectorAll('input[type="checkbox"]:not(#selectAll'+i+')')).every(function(c){ return c.checked; });
            if (allChecked) menu.querySelector('#selectAll'+i).checked = true;

            updateFiltered();
          });
        });

        updateFiltered();
      });
    });

    container.querySelectorAll('.filter-toggle').forEach(function(btn){
      btn.addEventListener('click', function (){
        const menu = container.querySelector('#'+btn.dataset.target);
        if (menu) menu.classList.toggle('visible');
      });
    });

    container.querySelector('#serialBtn').addEventListener('click', function (){
      const input = container.querySelector('#serialInput');
      const val = input ? input.value.trim() : '';
      if (!val) return;
      const row = rawData.find(function(r){ return r['Serial Number'] === val; });
      if (!row) { alert('Serial number not found'); return; }

      const path = getSelectedFields().map(function(f){ return row[f] || ''; });
      let node = root;
      path.forEach(function(name){
        if (node && node.children) node = node.children.find(function(c){ return c.data.name === name; });
      });
      if (node) selectSlice(node);
    });

    [1,2,3,4].forEach(function(i){
      const sel = container.querySelector('#dropdownCircle'+i);
      if (sel) sel.dispatchEvent(new Event('change'));
    });
  }
