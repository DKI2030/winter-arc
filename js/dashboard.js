/**
 * dashboard.js — Main Analytics Dashboard & 90 Days Overview Grid
 */
const DashboardView = {
  monthlyChart: null,
  velocityChart: null,
  ninetyLineChart: null,
  activeNinetyFilter: 'all',
  inspectedDay: 1,

  init() {
    document.querySelectorAll('#ninetyFilterGroup .filter-chip').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#ninetyFilterGroup .filter-chip').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        this.activeNinetyFilter = btn.dataset.filter;
        this.renderNinetyGrid();
      });
    });

    document.getElementById('closeInspectorBtn').addEventListener('click', () => {
      document.getElementById('dayInspectorModal').classList.remove('open');
    });
    document.getElementById('closeInspectorFooterBtn').addEventListener('click', () => {
      document.getElementById('dayInspectorModal').classList.remove('open');
    });
    document.getElementById('jumpToDailyEditorBtn').addEventListener('click', () => {
      document.getElementById('dayInspectorModal').classList.remove('open');
      StorageManager.state.selectedDay = this.inspectedDay;
      StorageManager.save();
      App.switchTab('daily');
    });
  },

  render() {
    const summary = AnalyticsEngine.computeDashboardSummary(StorageManager.state);
    this.renderKpis(summary);
    this.renderPillarCards(summary);
    this.renderMonthlySection(summary);
    this.renderInsights(summary);
    this.renderDashboardCharts(summary);
    this.renderNinetyGrid(summary);
    this.renderNinetyChart(summary);
  },

  renderKpis(summary) {
    const kpis = [
      { label: 'Total Days', value: '90', sub: 'Winter Arc Protocol' },
      { label: 'Days Completed', value: summary.daysCompleted, sub: '≥80% daily score' },
      { label: 'Tasks Completed', value: summary.totalTasksCompleted, sub: `of ${summary.totalTasksPlanned} planned` },
      { label: 'Overall Completion', value: `${summary.overallCompletionPct}%`, sub: 'Cumulative score' },
      { label: 'Current Week', value: `W${summary.currentWeek}`, sub: `Active Day D${StorageManager.state.selectedDay}` },
      { label: 'Best Streak', value: `${summary.currentStreak}d`, sub: 'Consecutive ≥80% days' }
    ];

    document.getElementById('dashboardKpiGrid').innerHTML = kpis.map(k => `
      <div class="kpi-card">
        <div class="kpi-label">${k.label}</div>
        <div class="kpi-value">${k.value}</div>
        <div class="kpi-sub">${k.sub}</div>
      </div>
    `).join('');
  },

  renderPillarCards(summary) {
    document.getElementById('dashboardPillarsGrid').innerHTML = PILLARS_META.map(p => {
      const st = summary.pillars[p.id];
      const delta = summary.pillarTrends[p.id];
      const trendLabel = delta > 0 ? `+${delta}% 2nd half` : delta < 0 ? `${delta}% 2nd half` : 'Steady';
      return `
        <div class="pillar-stat-card">
          <div class="pillar-stat-top">
            <span class="pillar-stat-name">${p.name}</span>
            <span class="pillar-stat-pct">${st.pct}%</span>
          </div>
          <div class="progress-track">
            <div class="progress-fill" style="width:${st.pct}%"></div>
          </div>
          <div class="pillar-stat-meta">
            <span>${st.completed}/${st.planned} tasks</span>
            <span>${trendLabel}</span>
          </div>
        </div>
      `;
    }).join('');
  },

  renderMonthlySection(summary) {
    const [m1, m2, m3] = summary.months;
    const diff12 = m2.overallPct - m1.overallPct;
    const diff23 = m3.overallPct - m2.overallPct;

    document.getElementById('monthlyCardsGrid').innerHTML = summary.months.map((m, i) => {
      let deltaBadge = 'Baseline Phase';
      if (i === 1) deltaBadge = `${diff12 >= 0 ? '+' : ''}${diff12}% vs Month 1`;
      if (i === 2) deltaBadge = `${diff23 >= 0 ? '+' : ''}${diff23}% vs Month 2`;
      return `
        <div class="month-card">
          <div class="month-card-head">
            <span class="month-title">${m.label}</span>
            <span class="month-score">${m.overallPct}%</span>
          </div>
          <div class="progress-track mb-16">
            <div class="progress-fill" style="width:${m.overallPct}%"></div>
          </div>
          <div class="pillar-stat-meta">
            <span>${m.totalCompleted}/${m.totalPlanned} tasks</span>
            <span>${deltaBadge}</span>
          </div>
        </div>
      `;
    }).join('');
  },

  renderInsights(summary) {
    const insights = [
      {
        label: 'Strongest Pillar',
        val: summary.strongestPillar ? `${summary.strongestPillar.name} (${summary.strongestPillar.pct}%)` : 'No tasks set yet',
        desc: summary.strongestPillar ? `${summary.strongestPillar.completed} tasks completed` : 'Add tasks in Daily Chart'
      },
      {
        label: 'Focus Opportunity',
        val: summary.weakestPillar ? `${summary.weakestPillar.name} (${summary.weakestPillar.pct}%)` : 'No tasks set yet',
        desc: summary.weakestPillar ? 'Lowest completion rate among active pillars' : 'Add tasks to begin tracking'
      },
      {
        label: 'Best Performing Week',
        val: summary.bestWeek ? `Week ${summary.bestWeek.weekNumber} (${summary.bestWeek.overallPct}%)` : 'N/A',
        desc: summary.bestWeek ? `Days ${summary.bestWeek.startDay}–${summary.bestWeek.endDay}` : 'Complete daily tasks to rank weeks'
      },
      {
        label: 'Average Daily Completion',
        val: `${summary.avgDailyCompletionPct}%`,
        desc: 'Across days with scheduled tasks'
      },
      {
        label: 'Total Executed Tasks',
        val: `${summary.totalTasksCompleted}`,
        desc: `Out of ${summary.totalTasksPlanned} total planned`
      },
      {
        label: '90-Day Trajectory',
        val: `${summary.months[2].overallPct - summary.months[0].overallPct >= 0 ? '+' : ''}${summary.months[2].overallPct - summary.months[0].overallPct}%`,
        desc: 'Month 3 vs Month 1 net delta'
      }
    ];

    document.getElementById('dashboardInsightsGrid').innerHTML = insights.map(item => `
      <div class="insight-card">
        <span class="insight-label">${item.label}</span>
        <span class="insight-val">${item.val}</span>
        <span class="insight-desc">${item.desc}</span>
      </div>
    `).join('');
  },

  renderDashboardCharts(summary) {
    const ctxM = document.getElementById('monthlyComparisonChart');
    if (this.monthlyChart) this.monthlyChart.destroy();
    this.monthlyChart = new Chart(ctxM, {
      type: 'bar',
      data: {
        labels: PILLARS_META.map(p => p.name),
        datasets: [
          {
            label: 'Month 1',
            data: PILLARS_META.map(p => summary.months[0].pillars[p.id].pct),
            backgroundColor: '#3B82F6',
            borderRadius: 4
          },
          {
            label: 'Month 2',
            data: PILLARS_META.map(p => summary.months[1].pillars[p.id].pct),
            backgroundColor: '#14B8A6',
            borderRadius: 4
          },
          {
            label: 'Month 3',
            data: PILLARS_META.map(p => summary.months[2].pillars[p.id].pct),
            backgroundColor: '#22C55E',
            borderRadius: 4
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          y: { beginAtZero: true, max: 100, grid: { color: 'rgba(148,163,184,0.1)' }, ticks: { color: '#94A3B8' } },
          x: { grid: { display: false }, ticks: { color: '#94A3B8' } }
        },
        plugins: { legend: { labels: { color: '#F8FAFC' } } }
      }
    });

    const ctxV = document.getElementById('weeklyVelocityChart');
    if (this.velocityChart) this.velocityChart.destroy();
    this.velocityChart = new Chart(ctxV, {
      type: 'line',
      data: {
        labels: summary.weeks.map(w => `W${w.weekNumber}`),
        datasets: [{
          label: 'Weekly Completion %',
          data: summary.weeks.map(w => w.overallPct),
          borderColor: '#14B8A6',
          backgroundColor: 'rgba(20, 184, 166, 0.16)',
          fill: true,
          tension: 0.35,
          pointRadius: 4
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
  },

  renderNinetyGrid(precomputedSummary = null) {
    const summary = precomputedSummary || AnalyticsEngine.computeDashboardSummary(StorageManager.state);
    const grid = document.getElementById('ninetyDaysGrid');
    grid.innerHTML = '';

    summary.dayDetails.forEach(d => {
      if (this.activeNinetyFilter !== 'all' && d.statusClass !== this.activeNinetyFilter) {
        return;
      }

      const tile = document.createElement('div');
      tile.className = `day-tile status-${d.statusClass}`;
      tile.innerHTML = `
        <div class="day-tile-top">
          <span class="day-tile-num">D${d.dayNumber}</span>
          <span class="day-tile-pct">${d.percentage}%</span>
        </div>
        <div class="day-tile-date">${d.date} • ${d.statusLabel}</div>
        <div class="mini-pillar-bars">
          ${PILLARS_META.map(p => `
            <div class="mini-bar" title="${p.name}: ${d.pillars[p.id].pct}%">
              <span style="width:${d.pillars[p.id].pct}%"></span>
            </div>
          `).join('')}
        </div>
      `;

      tile.addEventListener('click', () => this.openInspector(d.dayNumber));
      grid.appendChild(tile);
    });
  },

  renderNinetyChart(summary) {
    const ctx = document.getElementById('ninetyDayLineChart');
    if (this.ninetyLineChart) this.ninetyLineChart.destroy();
    this.ninetyLineChart = new Chart(ctx, {
      type: 'line',
      data: {
        labels: summary.dayDetails.map(d => `D${d.dayNumber}`),
        datasets: [{
          label: 'Daily Score %',
          data: summary.dayDetails.map(d => d.percentage),
          borderColor: '#3B82F6',
          backgroundColor: 'rgba(59, 130, 246, 0.12)',
          fill: true,
          tension: 0.25,
          pointRadius: 1.5
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          y: { beginAtZero: true, max: 100, grid: { color: 'rgba(148,163,184,0.1)' }, ticks: { color: '#94A3B8' } },
          x: { grid: { display: false }, ticks: { color: '#94A3B8', maxTicksLimit: 15 } }
        },
        plugins: { legend: { display: false } }
      }
    });
  },

  openInspector(dayNumber) {
    this.inspectedDay = dayNumber;
    const dayObj = StorageManager.state.days[dayNumber - 1];
    const stats = AnalyticsEngine.computeDayStats(dayObj);

    document.getElementById('inspectorTitle').textContent = `D${dayNumber} — ${dayObj.date} (${stats.percentage}%)`;
    const body = document.getElementById('inspectorBody');
    body.innerHTML = `
      <p class="muted-small mb-16">Week ${dayObj.weekNumber} • ${stats.totalCompleted} of ${stats.totalPlanned} planned tasks completed</p>
      ${PILLARS_META.map(p => {
        const tasks = dayObj.tasks[p.id] || [];
        return `
          <div style="margin-bottom:12px;">
            <strong style="font-size:0.84rem;color:#93C5FD;">${p.name} (${stats.pillars[p.id].completed}/${stats.pillars[p.id].planned})</strong>
            <ul style="margin:4px 0 0 18px;font-size:0.8rem;color:#CBD5E1;">
              ${tasks.length === 0 ? '<li style="color:#64748B;">No tasks configured</li>' : tasks.map(t => `
                <li>[${t.status.toUpperCase()}] ${DailyView.escapeHtml(t.title)}</li>
              `).join('')}
            </ul>
          </div>
        `;
      }).join('')}
      ${dayObj.notes ? `<div style="margin-top:12px;padding:10px;background:#17243A;border-radius:8px;font-size:0.8rem;"><strong>Notes:</strong> ${DailyView.escapeHtml(dayObj.notes)}</div>` : ''}
    `;

    document.getElementById('dayInspectorModal').classList.add('open');
  }
};
