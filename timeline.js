export function drawTimeline(data, container){
    container.innerHTML = `
      <h1>PSM Timeline</h1>
      <div id="timeline-chart" style="position:relative;">
        <svg id="timeline-svg"></svg>
        <div class="tooltip" id="timeline-tip" style="opacity:0; transition:opacity .15s"></div>
      </div>
    `;

    const svgEl = container.querySelector('#timeline-svg');
    const tip   = d3.select(container).select('#timeline-tip');

    const margin       = { top: 50, right: 240, bottom: 24, left: 12 };
    const fullWidth    = Math.max(900, container.clientWidth || 1200);
    const innerWidth   = fullWidth - margin.left - margin.right;
    const barThickness = 18;
    const barGap       = 10;
    const laneHeight   = barThickness + barGap;

    const parseDate  = d3.timeParse("%m/%d/%Y");
    const formatDate = d3.timeFormat("%m/%d/%Y");

    const cols = data.columns.map(function(c){ return c.trim(); });
    const pick = function(cands){
      return cols.find(function(c){ return cands.some(function(x){ return c.toLowerCase() === x.toLowerCase(); }); }) ||
             cols.find(function(c){ return cands.some(function(x){ return c.toLowerCase().includes(x.toLowerCase()); }); }) ||
             cols[0];
    };

    const colPart = pick(['Part Number','Part']);
    const colUnit = pick(['Unit Name','Plant Name','Unit','Plant']);
    const colDate = pick(['Event Date','Date','Installation Date','Start Date']);
    const colHrs  = pick(['Total Fired Hours','Factored Fired Hours','Hours','Duration']);

    const events = data.map(function(d){
      const start = parseDate(String(d[colDate] || '').trim());
      const hours = +(String(d[colHrs] || '').replace(/,/g,''));
      return {
        part:  String(d[colPart] || '').trim(),
        unit:  String(d[colUnit] || '').trim(),
        start: start,
        end:   (start && isFinite(hours)) ? new Date(start.getTime() + hours * 3600*1000) : null,
        hours: isFinite(hours) ? hours : 0
      };
    }).filter(function(d){ return d.start && d.end && d.part; });

    const rolled = d3.rollup(
      events,
      function(evts){
        return {
          part:  evts[0].part,
          unit:  evts.map(function(e){ return e.unit; }).sort()[0],
          start: d3.min(evts, function(e){ return e.start; }),
          end:   d3.max(evts, function(e){ return e.end; }),
          hours: d3.sum(evts, function(e){ return e.hours; })
        };
      },
      function(d){ return d.part; }
    );

    const rows = Array.from(rolled.values()).sort(function(a,b){ return a.start - b.start; });

    const lanes = [];
    rows.forEach(function(d){
      let i = lanes.findIndex(function(endTime){ return endTime <= d.start; });
      if (i === -1){ i = lanes.length; lanes.push(d.end); }
      else { lanes[i] = d.end; }
      d.lane = i;
    });

    const height = lanes.length * laneHeight + margin.top + margin.bottom;

    const extent = d3.extent(rows.flatMap(function(d){ return [d.start, d.end]; }));
    const x = d3.scaleTime()
      .domain(extent[0] ? extent : [new Date(), new Date()])
      .range([0, innerWidth]);

    const color = d3.scaleOrdinal(d3.schemeSet2)
      .domain(Array.from(new Set(rows.map(function(d){ return d.part; }))));

    const svg = d3.select(svgEl)
      .attr('width', '100%')
      .attr('height', height)
      .attr('viewBox', `0 0 ${fullWidth} ${height}`)
      .attr('preserveAspectRatio', 'xMinYMin meet');

    const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);

    g.append('g').attr('class','axis--x')
      .call(d3.axisTop(x).ticks(d3.timeYear.every(1)).tickFormat(d3.timeFormat('%Y')));

    g.selectAll('rect')
      .data(rows)
      .join('rect')
        .attr('x', function(d){ return x(d.start); })
        .attr('y', function(d){ return d.lane * laneHeight; })
        .attr('width', function(d){ return Math.max(1, x(d.end) - x(d.start)); })
        .attr('height', barThickness)
        .attr('rx', 4).attr('ry', 4)
        .attr('fill', function(d){ return color(d.part); })
        .attr('stroke', '#0e1015')
        .on('mouseover', function(e,d){
          tip.style('opacity', 1)
             .html(`
              <strong>Part:</strong> ${d.part}<br/>
              <strong>Unit:</strong> ${d.unit}<br/>
              <strong>${formatDate(d.start)}</strong> → <strong>${formatDate(d.end)}</strong><br/>
              <strong>Total hrs:</strong> ${d.hours.toLocaleString()}
             `)
             .style('left', (e.offsetX + margin.left + 12) + 'px')
             .style('top',  (e.offsetY + margin.top  + 12) + 'px');
        })
        .on('mousemove', function(e){
          tip.style('left', (e.offsetX + margin.left + 12) + 'px')
             .style('top',  (e.offsetY + margin.top  + 12) + 'px');
        })
        .on('mouseout', function(){ tip.style('opacity', 0); });

    g.selectAll('text.label')
      .data(rows)
      .join('text')
        .attr('class', 'label')
        .attr('x', function(d){ return x(d.end) + 6; })
        .attr('y', function(d){ return d.lane * laneHeight + barThickness / 2; })
        .attr('alignment-baseline','middle')
        .style('font-size','12px')
        .style('fill','#cfd3db')
        .text(function(d){ return d.unit; });
  }
