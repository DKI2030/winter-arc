/**
 * daily.js — Daily Chart interactive task management (blank by default, fully customizable)
 */
const DailyView = {
  editingTaskContext: null,
  deletingTaskContext: null,

  init() {
    this.populateDayDropdown();
    this.bindEvents();
  },

  populateDayDropdown() {
    const select = document.getElementById('daySelectDropdown');
    const currentVal = StorageManager.state.selectedDay || 1;
    select.innerHTML = '';
    StorageManager.state.days.forEach(d => {
      const opt = document.createElement('option');
      opt.value = d.dayNumber;
      opt.textContent = `D${d.dayNumber} — Day ${d.dayNumber} (${d.date})`;
      select.appendChild(opt);
    });
    select.value = currentVal;
  },

  bindEvents() {
    const select = document.getElementById('daySelectDropdown');
    select.addEventListener('change', (e) => {
      StorageManager.state.selectedDay = Number(e.target.value);
      StorageManager.state.selectedWeek = Math.ceil(StorageManager.state.selectedDay / 7);
      StorageManager.save();
      App.refreshAll();
    });

    document.getElementById('prevDayBtn').addEventListener('click', () => {
      if (StorageManager.state.selectedDay > 1) {
        StorageManager.state.selectedDay--;
        StorageManager.state.selectedWeek = Math.ceil(StorageManager.state.selectedDay / 7);
        StorageManager.save();
        App.refreshAll();
      }
    });

    document.getElementById('nextDayBtn').addEventListener('click', () => {
      if (StorageManager.state.selectedDay < 90) {
        StorageManager.state.selectedDay++;
        StorageManager.state.selectedWeek = Math.ceil(StorageManager.state.selectedDay / 7);
        StorageManager.save();
        App.refreshAll();
      }
    });

    const dailyStartInput = document.getElementById('dailyStartDateInput');
    const handleDailyStartDate = (e) => {
      const updated = StorageManager.updateStartDate(e.target.value);
      if (updated) {
        App.syncStartDateInputs();
        DailyView.populateDayDropdown();
        App.refreshAll();
        App.toast(`Start date set to ${StorageManager.state.startDate}. All 90 days updated.`);
      }
    };
    dailyStartInput.addEventListener('change', handleDailyStartDate);
    dailyStartInput.addEventListener('input', handleDailyStartDate);

    document.getElementById('copyPrevDayTasksBtn').addEventListener('click', () => {
      const dayNum = StorageManager.state.selectedDay;
      if (dayNum === 1) {
        App.toast('Day 1 has no previous day to copy from.');
        return;
      }
      const ok = StorageManager.copyTasksFromPreviousDay(dayNum);
      if (ok) {
        App.refreshAll();
        App.toast(`Copied tasks from Day ${dayNum - 1} to Day ${dayNum}.`);
      } else {
        App.toast(`Day ${dayNum - 1} has no tasks to copy.`);
      }
    });

    const openModal = (defaultPillar = 'communication') => {
      this.editingTaskContext = null;
      document.getElementById('taskModalTitle').textContent = 'Add Custom Task';
      document.getElementById('taskPillarSelect').value = defaultPillar;
      document.getElementById('taskPillarSelect').disabled = false;
      document.getElementById('taskTitleInput').value = '';
      document.getElementById('taskTargetInput').value = '';
      document.getElementById('taskScopeGroup').style.display = 'block';
      document.getElementById('modalCurrentDayText').textContent = `D${StorageManager.state.selectedDay}`;
      document.getElementById('taskModal').classList.add('open');
      document.getElementById('taskTitleInput').focus();
    };

    document.getElementById('openAddTaskModalBtn').addEventListener('click', () => openModal());
    document.getElementById('bannerAddTaskBtn').addEventListener('click', () => openModal());
    document.getElementById('quickAddTaskTopBtn').addEventListener('click', () => openModal());

    const closeModal = () => {
      document.getElementById('taskModal').classList.remove('open');
      this.editingTaskContext = null;
    };

    document.getElementById('closeTaskModalBtn').addEventListener('click', closeModal);
    document.getElementById('cancelTaskModalBtn').addEventListener('click', closeModal);

    document.getElementById('taskForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const pillarId = document.getElementById('taskPillarSelect').value;
      const title = document.getElementById('taskTitleInput').value;
      const target = document.getElementById('taskTargetInput').value;
      const scope = document.getElementById('taskScopeSelect').value;
      const dayNum = StorageManager.state.selectedDay;

      if (this.editingTaskContext) {
        StorageManager.editTask(
          dayNum,
          this.editingTaskContext.pillarId,
          this.editingTaskContext.taskId,
          title,
          target
        );
        App.toast('Task updated.');
      } else {
        StorageManager.addTask(dayNum, pillarId, title, target, scope);
        App.toast(scope === 'single' ? `Task added to Day ${dayNum}.` : 'Custom task applied across selected days.');
      }

      closeModal();
      App.refreshAll();
    });

    const closeDeleteModal = () => {
      document.getElementById('deleteTaskModal').classList.remove('open');
      this.deletingTaskContext = null;
    };
    document.getElementById('closeDeleteModalBtn').addEventListener('click', closeDeleteModal);
    document.getElementById('cancelDeleteModalBtn').addEventListener('click', closeDeleteModal);
    document.getElementById('confirmDeleteTaskBtn').addEventListener('click', () => {
      if (!this.deletingTaskContext) return;
      const scope = document.getElementById('deleteScopeSelect').value;
      const count = StorageManager.deleteTask(
        this.deletingTaskContext.dayNum,
        this.deletingTaskContext.pillarId,
        this.deletingTaskContext.taskId,
        scope
      );
      closeDeleteModal();
      App.refreshAll();
      if (scope === 'all90') {
        App.toast(`Task deleted across all 90 days (${count} days updated).`);
      } else if (scope === 'forward') {
        App.toast(`Task deleted from D${StorageManager.state.selectedDay} to D90 (${count} days updated).`);
      } else {
        App.toast(`Task deleted from Day ${StorageManager.state.selectedDay}.`);
      }
    });

    const notesInput = document.getElementById('dailyNotesInput');
    notesInput.addEventListener('input', () => {
      const statusEl = document.getElementById('noteSaveStatus');
      statusEl.textContent = 'Saving...';
      StorageManager.updateNotes(StorageManager.state.selectedDay, notesInput.value);
      setTimeout(() => { statusEl.textContent = 'Auto-saved'; }, 300);
    });
  },

  openDeleteModal(dayNum, pillarId, task) {
    this.deletingTaskContext = { dayNum, pillarId, taskId: task.id };
    document.getElementById('deleteTaskTitleLabel').textContent = task.title;
    document.getElementById('deleteCurrentDayText').textContent = `D${dayNum}`;

    const normTitle = (task.title || '').trim().toLowerCase();
    const normTarget = (task.target || '').trim().toLowerCase();
    let matchingDaysCount = 0;
    StorageManager.state.days.forEach(d => {
      const found = (d.tasks[pillarId] || []).some(
        t => (t.title || '').trim().toLowerCase() === normTitle && (t.target || '').trim().toLowerCase() === normTarget
      );
      if (found) matchingDaysCount++;
    });

    const scopeSelect = document.getElementById('deleteScopeSelect');
    scopeSelect.value = matchingDaysCount > 1 ? 'all90' : 'single';
    document.getElementById('deleteTaskModal').classList.add('open');
  },

  openEditModal(pillarId, task) {
    this.editingTaskContext = { pillarId, taskId: task.id };
    document.getElementById('taskModalTitle').textContent = 'Edit Task';
    document.getElementById('taskPillarSelect').value = pillarId;
    document.getElementById('taskPillarSelect').disabled = true;
    document.getElementById('taskTitleInput').value = task.title;
    document.getElementById('taskTargetInput').value = task.target || '';
    document.getElementById('taskScopeGroup').style.display = 'none';
    document.getElementById('taskModal').classList.add('open');
  },

  render() {
    const dayNum = StorageManager.state.selectedDay;
    const dayObj = StorageManager.state.days[dayNum - 1];
    const stats = AnalyticsEngine.computeDayStats(dayObj);

    document.getElementById('daySelectDropdown').value = dayNum;
    document.getElementById('navDayBadge').textContent = `D${dayNum}`;
    document.getElementById('dailyWeekBadge').textContent = `Week ${dayObj.weekNumber}`;
    document.getElementById('dailyDateLabel').textContent = dayObj.date;
    document.getElementById('dailyStartDateInput').value = StorageManager.state.startDate;

    const circle = document.getElementById('dailyRingCircle');
    const radius = 31;
    const circumference = 2 * Math.PI * radius;
    circle.style.strokeDasharray = `${circumference} ${circumference}`;
    const offset = circumference - (stats.percentage / 100) * circumference;
    circle.style.strokeDashoffset = offset;

    document.getElementById('dailyScorePercent').textContent = `${stats.percentage}%`;
    document.getElementById('dailyTaskFraction').textContent = `${stats.totalCompleted}/${stats.totalPlanned}`;

    const banner = document.getElementById('emptyDayBanner');
    if (stats.totalRawTasks === 0) {
      banner.style.display = 'flex';
      document.getElementById('emptyBannerDayLabel').textContent = `Day ${dayNum}`;
    } else {
      banner.style.display = 'none';
    }

    const container = document.getElementById('dailyPillarsContainer');
    container.innerHTML = '';

    PILLARS_META.forEach(p => {
      const pStats = stats.pillars[p.id];
      const tasks = dayObj.tasks[p.id] || [];

      const card = document.createElement('div');
      card.className = 'pillar-card';
      card.innerHTML = `
        <div class="pillar-card-head">
          <div class="pillar-title-wrap">
            <div class="pillar-icon"><i data-lucide="${p.icon}"></i></div>
            <div>
              <h3>${p.name}</h3>
            </div>
          </div>
          <span class="pillar-count-badge">${pStats.completed}/${pStats.planned} (${pStats.pct}%)</span>
        </div>
        <div class="progress-track">
          <div class="progress-fill" style="width: ${pStats.pct}%"></div>
        </div>
        <div class="pillar-inline-add">
          <input type="text" placeholder="Add ${p.name} task for D${dayNum}..." data-pillar="${p.id}" class="quick-pillar-input" />
          <button class="btn btn-secondary btn-sm quick-pillar-add-btn" data-pillar="${p.id}" title="Add task">
            <i data-lucide="plus"></i>
          </button>
        </div>
        <div class="task-list" id="taskList-${p.id}"></div>
      `;

      const listEl = card.querySelector(`#taskList-${p.id}`);
      if (tasks.length === 0) {
        listEl.innerHTML = `<div class="empty-pillar-slot">No tasks added for ${p.name} yet. Type above to set your task.</div>`;
      } else {
        tasks.forEach(task => {
          const isRest = task.status === 'rest' || task.status === 'unscheduled';
          const isDone = task.status === 'completed';

          const item = document.createElement('div');
          item.className = `task-item status-${task.status}`;
          item.innerHTML = `
            <div class="task-left">
              <button class="task-checkbox" title="Toggle Completed">
                ${isDone ? '<i data-lucide="check" style="width:14px;height:14px;"></i>' : ''}
              </button>
              <div class="task-text-wrap">
                <div class="task-title">${this.escapeHtml(task.title)}</div>
                ${task.target ? `<span class="task-target">${this.escapeHtml(task.target)}</span>` : ''}
              </div>
            </div>
            <div class="task-controls">
              <button class="state-pill-btn ${isRest ? 'active' : ''}" title="Mark as ${p.restLabel}">
                ${p.restLabel}
              </button>
              <button class="task-mini-btn edit" title="Edit Task"><i data-lucide="pencil" style="width:13px;height:13px;"></i></button>
              <button class="task-mini-btn del" title="Delete Task"><i data-lucide="trash-2" style="width:13px;height:13px;"></i></button>
            </div>
          `;

          item.querySelector('.task-checkbox').addEventListener('click', () => {
            StorageManager.toggleTaskComplete(dayNum, p.id, task.id);
            App.refreshAll();
          });

          item.querySelector('.state-pill-btn').addEventListener('click', () => {
            StorageManager.toggleTaskRestOrUnscheduled(dayNum, p.id, task.id);
            App.refreshAll();
          });

          item.querySelector('.edit').addEventListener('click', () => {
            this.openEditModal(p.id, task);
          });

          item.querySelector('.del').addEventListener('click', () => {
            this.openDeleteModal(dayNum, p.id, task);
          });

          listEl.appendChild(item);
        });
      }

      const inputEl = card.querySelector('.quick-pillar-input');
      const addBtn = card.querySelector('.quick-pillar-add-btn');
      const handleQuickAdd = () => {
        if (!inputEl.value.trim()) return;
        StorageManager.addTask(dayNum, p.id, inputEl.value, '', 'single');
        inputEl.value = '';
        App.refreshAll();
      };

      addBtn.addEventListener('click', handleQuickAdd);
      inputEl.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          handleQuickAdd();
        }
      });

      container.appendChild(card);
    });

    document.getElementById('dailyNotesInput').value = dayObj.notes || '';
  },

  escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
};
