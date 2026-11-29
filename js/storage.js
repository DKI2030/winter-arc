/**
 * storage.js — Persistent state management for 90 Days Winter Arc
 */
const STORAGE_KEY_PREFIX = 'winter_arc_custom_protocol_v2';

const PILLARS_META = [
  { id: 'communication', name: 'Communication', icon: 'message-square', restLabel: 'Rest' },
  { id: 'physical', name: 'Physical', icon: 'dumbbell', restLabel: 'Rest Day' },
  { id: 'mental', name: 'Mental Control', icon: 'brain', restLabel: 'Rest' },
  { id: 'strength', name: 'Strength', icon: 'flame', restLabel: 'Rest' },
  { id: 'skills', name: 'Skills', icon: 'code-2', restLabel: 'Not Scheduled' }
];

function getTodayISO() {
  const d = new Date();
  const offset = d.getTimezoneOffset();
  const local = new Date(d.getTime() - offset * 60000);
  return local.toISOString().split('T')[0];
}

function normalizeDateISO(dateStr) {
  if (!dateStr || typeof dateStr !== 'string') return null;
  const trimmed = dateStr.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 1900 || year > 2199 || month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }
  const dt = new Date(Date.UTC(year, month - 1, day));
  if (
    dt.getUTCFullYear() !== year ||
    dt.getUTCMonth() !== month - 1 ||
    dt.getUTCDate() !== day
  ) {
    return null;
  }
  return trimmed;
}

function addDaysISO(startDateStr, daysToAdd) {
  const validStart = normalizeDateISO(startDateStr) || getTodayISO();
  const [y, m, d] = validStart.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + daysToAdd));
  return dt.toISOString().split('T')[0];
}

function uid() {
  return 't_' + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
}

function createEmptyTemplate() {
  return {
    communication: [],
    physical: [],
    mental: [],
    strength: [],
    skills: []
  };
}

function buildFreshState(startDate = getTodayISO(), template = createEmptyTemplate()) {
  const validStart = normalizeDateISO(startDate) || getTodayISO();
  const days = [];
  for (let i = 1; i <= 90; i++) {
    const dayTasks = {};
    PILLARS_META.forEach(p => {
      dayTasks[p.id] = (template[p.id] || []).map(t => ({
        id: uid(),
        title: t.title,
        target: t.target || '',
        status: 'pending'
      }));
    });

    days.push({
      dayNumber: i,
      weekNumber: Math.ceil(i / 7),
      date: addDaysISO(validStart, i - 1),
      tasks: dayTasks,
      notes: ''
    });
  }

  return {
    startDate: validStart,
    selectedDay: 1,
    selectedWeek: 1,
    defaultTemplate: template,
    days
  };
}

const StorageManager = {
  state: null,
  activeUserId: null,
  _saveTimer: null,

  // Each signed-in account gets its own browser cache. Cloud data remains authoritative.
  getUserStorageKey(userId = this.activeUserId) {
    return userId ? `${STORAGE_KEY_PREFIX}_${userId}` : null;
  },

  async init() {
    const { data: { user }, error: authError } = await supabaseClient.auth.getUser();
    if (authError || !user) throw new Error('Please log in to load your growth data.');

    // Cancel any pending save from a previous account before switching identities.
    clearTimeout(this._saveTimer);
    this._saveTimer = null;
    this.activeUserId = user.id;

    // Always load from this exact user's cloud row. Never migrate a shared browser
    // localStorage record into a different account automatically.
    const { data: cloudRow, error } = await supabaseClient
      .from('user_protocols')
      .select('state')
      .eq('user_id', user.id)
      .maybeSingle();
    if (error) throw error;

    if (cloudRow && cloudRow.state) {
      this.state = cloudRow.state;
      this.normalizeLoadedState();
      return this.state;
    }

    // A new account starts with a clean state. The user can import a JSON backup
    // explicitly if they intend to transfer data to this account.
    this.state = buildFreshState(getTodayISO(), createEmptyTemplate());
    await this.persistNow();
    return this.state;
  },

  normalizeLoadedState() {
    if (!this.state || !Array.isArray(this.state.days) || this.state.days.length !== 90) {
      this.state = buildFreshState(getTodayISO(), createEmptyTemplate());
    }
    if (!this.state.defaultTemplate) this.state.defaultTemplate = createEmptyTemplate();
    const validStart = normalizeDateISO(this.state.startDate) || getTodayISO();
    this.state.startDate = validStart;
    this.state.days.forEach((day, idx) => {
      day.dayNumber = idx + 1;
      day.weekNumber = Math.ceil((idx + 1) / 7);
      day.date = addDaysISO(validStart, idx);
    });
    this.save();
  },

  save() {
    if (!this.state || !this.activeUserId) return;
    // Cache is isolated by account ID; it is never used to initialize another account.
    try {
      const key = this.getUserStorageKey();
      if (key) localStorage.setItem(key, JSON.stringify(this.state));
    } catch (e) {
      console.error('Local cache save error:', e);
    }
    clearTimeout(this._saveTimer);
    this._saveTimer = setTimeout(() => {
      this.persistNow().catch(error => console.error('Cloud save failed:', error));
    }, 450);
  },

  async persistNow() {
    clearTimeout(this._saveTimer);
    this._saveTimer = null;
    const expectedUserId = this.activeUserId;
    const { data: { user }, error: authError } = await supabaseClient.auth.getUser();
    if (authError || !user || !this.state || !expectedUserId || user.id !== expectedUserId) {
      throw new Error('Cannot save: the active account changed. Please reload and try again.');
    }
    const { error } = await supabaseClient.from('user_protocols').upsert({
      user_id: expectedUserId,
      state: this.state,
      updated_at: new Date().toISOString()
    }, { onConflict: 'user_id' });
    if (error) throw error;
  },

  updateStartDate(newStartDate) {
    const validDate = normalizeDateISO(newStartDate);
    if (!validDate) return false;
    this.state.startDate = validDate;
    this.state.days.forEach((day, idx) => {
      day.date = addDaysISO(validDate, idx);
      day.weekNumber = Math.ceil((idx + 1) / 7);
    });
    this.save();
    return true;
  },

  addTask(dayNumber, pillarId, title, target = '', scope = 'single') {
    const cleanTitle = title.trim();
    if (!cleanTitle) return;

    const applyToDay = (dayObj) => {
      if (!dayObj.tasks[pillarId]) dayObj.tasks[pillarId] = [];
      dayObj.tasks[pillarId].push({
        id: uid(),
        title: cleanTitle,
        target: target.trim(),
        status: 'pending'
      });
    };

    if (scope === 'single') {
      const dayObj = this.state.days[dayNumber - 1];
      if (dayObj) applyToDay(dayObj);
    } else if (scope === 'forward') {
      for (let i = dayNumber - 1; i < 90; i++) {
        applyToDay(this.state.days[i]);
      }
    } else if (scope === 'all90') {
      this.state.days.forEach(applyToDay);
    }

    this.save();
  },

  editTask(dayNumber, pillarId, taskId, newTitle, newTarget) {
    const dayObj = this.state.days[dayNumber - 1];
    if (!dayObj) return;
    const task = (dayObj.tasks[pillarId] || []).find(t => t.id === taskId);
    if (task) {
      task.title = newTitle.trim() || task.title;
      task.target = newTarget.trim();
      this.save();
    }
  },

  deleteTask(dayNumber, pillarId, taskId, scope = 'single') {
    const sourceDay = this.state.days[dayNumber - 1];
    if (!sourceDay) return 0;
    const targetTask = (sourceDay.tasks[pillarId] || []).find(t => t.id === taskId);
    if (!targetTask) return 0;

    const matchTitle = targetTask.title.trim().toLowerCase();
    const matchTarget = (targetTask.target || '').trim().toLowerCase();
    let deletedDays = 0;

    const removeFromDay = (dayObj, byIdOnly = false) => {
      const list = dayObj.tasks[pillarId] || [];
      const before = list.length;
      dayObj.tasks[pillarId] = list.filter(t => {
        if (byIdOnly) return t.id !== taskId;
        const sameTitle = (t.title || '').trim().toLowerCase() === matchTitle;
        const sameTarget = (t.target || '').trim().toLowerCase() === matchTarget;
        return !(sameTitle && sameTarget);
      });
      if (dayObj.tasks[pillarId].length < before) {
        deletedDays++;
      }
    };

    if (scope === 'single') {
      removeFromDay(sourceDay, true);
    } else if (scope === 'forward') {
      for (let i = dayNumber - 1; i < 90; i++) {
        removeFromDay(this.state.days[i], false);
      }
    } else if (scope === 'all90') {
      this.state.days.forEach(d => removeFromDay(d, false));
    }

    this.save();
    return deletedDays;
  },

  toggleTaskComplete(dayNumber, pillarId, taskId) {
    const dayObj = this.state.days[dayNumber - 1];
    if (!dayObj) return;
    const task = (dayObj.tasks[pillarId] || []).find(t => t.id === taskId);
    if (task) {
      task.status = task.status === 'completed' ? 'pending' : 'completed';
      this.save();
    }
  },

  toggleTaskRestOrUnscheduled(dayNumber, pillarId, taskId) {
    const dayObj = this.state.days[dayNumber - 1];
    if (!dayObj) return;
    const task = (dayObj.tasks[pillarId] || []).find(t => t.id === taskId);
    if (!task) return;
    const inactiveState = pillarId === 'skills' ? 'unscheduled' : 'rest';
    task.status = task.status === inactiveState ? 'pending' : inactiveState;
    this.save();
  },

  copyTasksFromPreviousDay(dayNumber) {
    if (dayNumber <= 1) return false;
    const prevDay = this.state.days[dayNumber - 2];
    const currDay = this.state.days[dayNumber - 1];
    let copiedCount = 0;

    PILLARS_META.forEach(p => {
      const prevTasks = prevDay.tasks[p.id] || [];
      if (prevTasks.length > 0) {
        currDay.tasks[p.id] = prevTasks.map(t => ({
          id: uid(),
          title: t.title,
          target: t.target || '',
          status: 'pending'
        }));
        copiedCount += prevTasks.length;
      }
    });

    if (copiedCount > 0) this.save();
    return copiedCount > 0;
  },

  updateNotes(dayNumber, text) {
    const dayObj = this.state.days[dayNumber - 1];
    if (dayObj) {
      dayObj.notes = text;
      this.save();
    }
  },

  addTemplateTask(pillarId, title, target = '') {
    if (!title.trim()) return;
    if (!this.state.defaultTemplate[pillarId]) {
      this.state.defaultTemplate[pillarId] = [];
    }
    this.state.defaultTemplate[pillarId].push({
      id: uid(),
      title: title.trim(),
      target: target.trim()
    });
    this.save();
  },

  removeTemplateTask(pillarId, taskId) {
    this.state.defaultTemplate[pillarId] = (this.state.defaultTemplate[pillarId] || []).filter(t => t.id !== taskId);
    this.save();
  },

  applyTemplateToAllDays() {
    const tpl = this.state.defaultTemplate;
    this.state.days.forEach(day => {
      PILLARS_META.forEach(p => {
        day.tasks[p.id] = (tpl[p.id] || []).map(t => ({
          id: uid(),
          title: t.title,
          target: t.target || '',
          status: 'pending'
        }));
      });
    });
    this.save();
  },

  resetAll() {
    const start = normalizeDateISO(this.state.startDate) || getTodayISO();
    this.state = buildFreshState(start, createEmptyTemplate());
    this.save();
  },

  importState(parsedObj) {
    if (!parsedObj || !Array.isArray(parsedObj.days) || parsedObj.days.length !== 90) {
      throw new Error('Invalid Winter Arc backup file.');
    }
    this.state = parsedObj;
    const validStart = normalizeDateISO(this.state.startDate) || getTodayISO();
    this.state.startDate = validStart;
    this.state.days.forEach((day, idx) => {
      day.date = addDaysISO(validStart, idx);
    });
    this.save();
  }
};
