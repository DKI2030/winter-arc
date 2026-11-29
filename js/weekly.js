/**
 * weekly.js — 13-Week analytics & breakdown report
 */
const WeeklyView = {
  pillarChart: null,
  allWeeksChart: null,

  init() {
    const select = document.getElementById('weekSelectDropdown');
    select.innerHTML = '';
    for (let w = 1; w <= 13; w++) {
      const start = (w - 1) * 7 + 1;
      const end = Math.min(w * 7, 90);
      const opt = document.createElement('option');
      opt.value = w;
      opt.textContent = `Week ${w} (Days ${start}–${end})`;
      select.appendChild(opt);
    }

    select.addEventListener('change', (e) => {
      StorageManager.state.selectedWeek = Number(e.target.value);
      StorageManager.save();
      this.render();
    });

    document.getElementById('prevWeekBtn').addEventListener('click', () => {
      if (StorageManager.state.selectedWeek > 1) {
        StorageManager.state.selectedWeek--;
        StorageManager.save();
        this.render();
      }
    });

    document.getElementById('nextWeekBtn').addEventListener('click', () => {
      if (StorageManager.state.selectedWeek < 13) {
        StorageManager.state.selectedWeek++;
        StorageManager.save();
        this.render();
      }
    });

    document.getElementById('copyWeeklyReportBtn').addEventListener('click', () => {
      const wStats = AnalyticsEngine.computeWeekStats(StorageManager.state, StorageManager.state.selectedWeek);
      const lines = [
        `90 DAYS WINTER ARC — WEEK ${wStats.weekNumber} REPORT (Days ${wStats.startDay}–${wStats.endDay})`,
        `Overall Completion: ${wStats.overallPct}% (${wStats.totalCompleted}/${wStats.totalPlanned} tasks)`,
        ...PILLARS_META.map(p => `- ${p.name}: ${wStats.pillars[p.id].pct}% (${wStats.pillars[p.id].completed}/${wStats.pillars[p.id].planned})`)
      ];
      navigator.clipboard?.writeText(lines.join('\n'));
      App.toast(`Week ${wStats.weekNumber} summary copied to clipboard.`);
    });
  },

  render() {
    const weekNum = StorageManager.state.selectedWeek || 1;
    const wStats = AnalyticsEngine.computeWeekStats(StorageManager.state, weekNum);
    const allWeeks = AnalyticsEngine.computeAllWeeks(StorageManager.state);

    document.getElementById('weekSelectDropdown').value = weekNum;
    document.getElementById('weeklyChartBadge').textContent = `Week ${weekNum}`;
    const firstDate = wStats.dayDetails[0]?.date || '';
    const lastDate = wStats.dayDetails[wStats.dayDetails.length - 1]?.date || '';
    document.getElementById('weekDateSpan').textContent = `Days ${wStats.startDay}–${wStats.endDay} • ${firstDate} to ${lastDate}`;

    const pillsEl = document.getElementById('weeklySummaryPills');
    pillsEl.innerHTML = `
      <div class="week-stat-pill"><span>Weekly Score</span><strong>${wStats.overallPct}%</strong></div>
      <div class="week-stat-pill"><span>Completed</span><strong>${wStats.totalCompleted}/${wStats.totalPlanned}</strong></div>
      ${PILLARS_META.map(p => `
        <div class="week-stat-pill">
          <span>${p.name}</span>
          <strong>${wStats.pillars[p.id].pct}%</strong>
        </div>
      `).join('')}
    `;

    const tbody = document.querySelector('#weeklyBreakdownTable tbody');
    tbody.innerHTML = '';
    wStats.dayDetails.forEach(d => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td class="mono-cell"><strong>D${d.dayNumber}</strong></td>
        <td class="mono-cell">${d.date}</td>
        <td class="mono-cell">${d.pillars.communication.completed}/${d.pillars.communication.planned} (${d.pillars.communication.pct}%)</td>
        <td class="mono-cell">${d.pillars.physical.completed}/${d.pillars.physical.planned} (${d.pillars.physical.pct}%)</td>
        <td class="mono-cell">${d.pillars.mental.completed}/${d.pillars.mental.planned} (${d.pillars.mental.pct}%)</td>
        <td class="mono-cell">${d.pillars.strength.completed}/${d.pillars.strength.planned} (${d.pillars.strength.pct}%)</td>
        <td class="mono-cell">${d.pillars.skills.completed}/${d.pillars.skills.planned} (${d.pillars.skills.pct}%)</td>
        <td class="mono-cell"><strong>${d.percentage}%</strong></td>
      `;
      tr.addEventListener('click', () => {
        StorageManager.state.selectedDay = d.dayNumber;
        StorageManager.save();
        App.switchTab('daily');
      });
      tbody.appendChild(tr);
    });

    this.renderCharts(wStats, allWeeks);
  },

  renderCharts(wStats, allWeeks) {
    const ctx1 = document.getElementById('weeklyPillarBarChart');
    if (this.pillarChart) this.pillarChart.destroy();
    this.pillarChart = new Chart(ctx1, {
      type: 'bar',
      data: {
        labels: PILLARS_META.map(p => p.name),
        datasets: [{
          label: `Week ${wStats.weekNumber} %`,
          data: PILLARS_META.map(p => wStats.pillars[p.id].pct),
          backgroundColor: ['#3B82F6', '#14B8A6', '#8B5CF6', '#F59E0B', '#22C55E'],
          borderRadius: 6
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          y: { beginAtZero: true, max: 100, grid: { color: 'rgba(148,163,184,0.1)' }, ticks: { color: '#94A3B8' } },
          x: { grid: { display: false }, ticks: { color: '#94A3B8' } }
        },
        plugins: { legend: { display: false } }
      }
    });

    const ctx2 = document.getElementById('allWeeksComparisonChart');
    if (this.allWeeksChart) this.allWeeksChart.destroy();
    this.allWeeksChart = new Chart(ctx2, {
      type: 'bar',
      data: {
        labels: allWeeks.map(w => `W${w.weekNumber}`),
        datasets: [{
          label: 'Completion %',
          data: allWeeks.map(w => w.overallPct),
          backgroundColor: allWeeks.map(w => w.weekNumber === wStats.weekNumber ? '#14B8A6' : 'rgba(59, 130, 246, 0.55)'),
          borderRadius: 5
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          y: { beginAtZero: true, max: 100, grid: { color: 'rgba(148,163,184,0.1)' }, ticks: { color: '#94A3B8' } },
          x: { grid: { display: false }, ticks: { color: '#94A3B8' } }
        },
        plugins: { legend: { display: false } }
      }
    });
  }
};
