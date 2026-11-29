/**
 * app.js — Main application controller, navigation, template builder, and CSV/JSON import-export
 */
const TAB_TITLES = {
  dashboard: ['Executive Dashboard', 'Real-time 90-day personal growth telemetry'],
  daily: ['Daily Chart', 'Set and execute your custom daily tasks across all five pillars'],
  weekly: ['Weekly Chart', '13-week execution blocks and pillar comparison'],
  ninety: ['90 Days Chart', 'Complete 90-day visual matrix and progress trajectory']
};

const App = {
  async init() {
    const { data: { session }, error } = await supabaseClient.auth.getSession();
    if (error || !session) {
      window.location.replace('login.html');
      return;
    }
    await StorageManager.init();
    DailyView.init();
    WeeklyView.init();
    DashboardView.init();
    this.bindGlobalEvents();
    this.syncStartDateInputs();
    this.refreshAll();
    lucide.createIcons();
    const logoutButton = document.getElementById('logoutBtn');
    if (logoutButton) logoutButton.addEventListener('click', async () => {
      try {
        // Flush the current account's pending cloud save before ending its session.
        await StorageManager.persistNow();
      } catch (saveError) {
        this.toast('Could not sync the latest changes. Please try again.');
        console.error('Logout sync failed:', saveError);
        return;
      }
      const { error } = await supabaseClient.auth.signOut();
      if (error) this.toast(error.message);
      else window.location.replace('login.html');
    });
  },

  syncStartDateInputs() {
    const startVal = StorageManager.state.startDate;
    const sidebarInput = document.getElementById('startDateInput');
    const dailyInput = document.getElementById('dailyStartDateInput');
    if (sidebarInput && sidebarInput.value !== startVal) sidebarInput.value = startVal;
    if (dailyInput && dailyInput.value !== startVal) dailyInput.value = startVal;
  },

  bindGlobalEvents() {
    document.querySelectorAll('.nav-item').forEach(btn => {
      btn.addEventListener('click', () => {
        this.switchTab(btn.dataset.tab);
        this.closeMobileSidebar();
      });
    });

    document.getElementById('openSidebarBtn').addEventListener('click', () => {
      document.getElementById('sidebar').classList.add('open');
      document.getElementById('mobileOverlay').classList.add('open');
    });
    document.getElementById('closeSidebarBtn').addEventListener('click', () => this.closeMobileSidebar());
    document.getElementById('mobileOverlay').addEventListener('click', () => this.closeMobileSidebar());

    const startInput = document.getElementById('startDateInput');
    const handleStartDateChange = (e) => {
      const updated = StorageManager.updateStartDate(e.target.value);
      if (updated) {
        this.syncStartDateInputs();
        DailyView.populateDayDropdown();
        this.refreshAll();
        this.toast(`Start date updated to ${StorageManager.state.startDate} (D1–D90 auto-calculated).`);
      }
    };
    startInput.addEventListener('change', handleStartDateChange);
    startInput.addEventListener('input', handleStartDateChange);

    document.getElementById('manageTemplateBtn').addEventListener('click', () => {
      this.renderTemplateModal();
      document.getElementById('templateModal').classList.add('open');
    });
    document.getElementById('closeTemplateModalBtn').addEventListener('click', () => {
      document.getElementById('templateModal').classList.remove('open');
    });
    document.getElementById('closeTemplateFooterBtn').addEventListener('click', () => {
      document.getElementById('templateModal').classList.remove('open');
    });
    document.getElementById('applyTemplateAllDaysBtn').addEventListener('click', () => {
      if (confirm('This will apply your custom Default Routine tasks across all 90 days (D1–D90). Continue?')) {
        StorageManager.applyTemplateToAllDays();
        document.getElementById('templateModal').classList.remove('open');
        this.refreshAll();
        this.toast('Custom routine applied to all 90 days.');
      }
    });

    document.getElementById('exportCsvBtn').addEventListener('click', () => this.exportCSV());
    document.getElementById('exportJsonBtn').addEventListener('click', () => this.exportJSON());

    document.getElementById('importJsonInput').addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (ev) => {
        try {
          const parsed = JSON.parse(ev.target.result);
          StorageManager.importState(parsed);
          this.syncStartDateInputs();
          DailyView.populateDayDropdown();
          this.refreshAll();
          this.toast('JSON backup restored successfully.');
        } catch (err) {
          alert('Invalid JSON backup file: ' + err.message);
        }
      };
      reader.readAsText(file);
      e.target.value = '';
    });

    document.getElementById('resetAllBtn').addEventListener('click', () => {
      if (confirm('Are you sure you want to reset all 90 days and clear all custom tasks? This cannot be undone.')) {
        StorageManager.resetAll();
        this.syncStartDateInputs();
        DailyView.populateDayDropdown();
        this.refreshAll();
        this.toast('Protocol reset to a clean slate.');
      }
    });
  },

  closeMobileSidebar() {
    document.getElementById('sidebar').classList.remove('open');
    document.getElementById('mobileOverlay').classList.remove('open');
  },

  switchTab(tabId) {
    document.querySelectorAll('.nav-item').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.tab === tabId);
    });
    document.querySelectorAll('.view-section').forEach(sec => {
      sec.classList.toggle('active', sec.id === `view-${tabId}`);
    });
    const [title, sub] = TAB_TITLES[tabId] || TAB_TITLES.dashboard;
    document.getElementById('topbarTitle').textContent = title;
    document.getElementById('topbarSubtitle').textContent = sub;
    this.refreshAll();
  },

  refreshAll() {
    const days = StorageManager.state.days;
    this.syncStartDateInputs();
    document.getElementById('topbarDateRange').textContent = `${days[0].date} → ${days[89].date}`;
    DailyView.render();
    WeeklyView.render();
    DashboardView.render();
    lucide.createIcons();
  },

  renderTemplateModal() {
    const container = document.getElementById('templatePillarsList');
    container.innerHTML = '';

    PILLARS_META.forEach(p => {
      const list = StorageManager.state.defaultTemplate[p.id] || [];
      const box = document.createElement('div');
      box.className = 'template-pillar-box';
      box.innerHTML = `
        <div class="template-pillar-head">
          <span>${p.name}</span>
          <span class="badge-muted">${list.length} tasks</span>
        </div>
        <div class="pillar-inline-add">
          <input type="text" placeholder="Add default task for ${p.name}..." class="tpl-input" />
          <button type="button" class="btn btn-secondary btn-sm tpl-add-btn">Add</button>
        </div>
        <div class="template-task-chips">
          ${list.length === 0 ? '<span class="muted-small">No default tasks set</span>' : list.map(t => `
            <span class="template-chip">
              ${DailyView.escapeHtml(t.title)}
              <button type="button" data-id="${t.id}" title="Remove">&times;</button>
            </span>
          `).join('')}
        </div>
      `;

      const inp = box.querySelector('.tpl-input');
      const addFn = () => {
        if (!inp.value.trim()) return;
        StorageManager.addTemplateTask(p.id, inp.value);
        this.renderTemplateModal();
      };
      box.querySelector('.tpl-add-btn').addEventListener('click', addFn);
      inp.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') { e.preventDefault(); addFn(); }
      });

      box.querySelectorAll('.template-chip button').forEach(delBtn => {
        delBtn.addEventListener('click', () => {
          StorageManager.removeTemplateTask(p.id, delBtn.dataset.id);
          this.renderTemplateModal();
        });
      });

      container.appendChild(box);
    });
  },

  exportCSV() {
    const headers = ['Day', 'Date', 'Week', 'Communication_%', 'Physical_%', 'Mental_%', 'Strength_%', 'Skills_%', 'Completed', 'Planned', 'Overall_%', 'Notes'];
    const rows = StorageManager.state.days.map(d => {
      const s = AnalyticsEngine.computeDayStats(d);
      return [
        `D${d.dayNumber}`,
        d.date,
        d.weekNumber,
        s.pillars.communication.pct,
        s.pillars.physical.pct,
        s.pillars.mental.pct,
        s.pillars.strength.pct,
        s.pillars.skills.pct,
        s.totalCompleted,
        s.totalPlanned,
        s.percentage,
        `"${(d.notes || '').replace(/"/g, '""')}"`
      ].join(',');
    });

    const csv = [headers.join(','), ...rows].join('\n');
    this.downloadBlob(csv, `winter-arc-90-days-${StorageManager.state.startDate}.csv`, 'text/csv;charset=utf-8;');
    this.toast('CSV report downloaded.');
  },

  exportJSON() {
    const json = JSON.stringify(StorageManager.state, null, 2);
    this.downloadBlob(json, `winter-arc-backup-${StorageManager.state.startDate}.json`, 'application/json');
    this.toast('JSON backup downloaded.');
  },

  downloadBlob(content, filename, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  },

  toast(msg) {
    const container = document.getElementById('toastContainer');
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    container.appendChild(el);
    setTimeout(() => el.remove(), 3200);
  }
};

document.addEventListener('DOMContentLoaded', () => App.init());
