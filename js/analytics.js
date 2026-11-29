/**
 * analytics.js — Real-time calculation engine across Daily, Weekly, 90-Day, and Dashboard views
 */
const AnalyticsEngine = {
  computeDayStats(day) {
    let totalPlanned = 0;
    let totalCompleted = 0;
    let totalRawTasks = 0;
    const pillars = {};

    PILLARS_META.forEach(p => {
      const list = day.tasks[p.id] || [];
      totalRawTasks += list.length;
      const activeTasks = list.filter(t => t.status !== 'rest' && t.status !== 'unscheduled');
      const completedTasks = activeTasks.filter(t => t.status === 'completed');
      const planned = activeTasks.length;
      const completed = completedTasks.length;
      const pct = planned > 0 ? Math.round((completed / planned) * 100) : 0;

      pillars[p.id] = {
        planned,
        completed,
        rawCount: list.length,
        pct
      };

      totalPlanned += planned;
      totalCompleted += completed;
    });

    const percentage = totalPlanned > 0 ? Math.round((totalCompleted / totalPlanned) * 100) : 0;

    let statusClass = 'gray';
    let statusLabel = 'Not Started';
    if (totalPlanned > 0 && percentage >= 80) {
      statusClass = 'green';
      statusLabel = 'Excellent';
    } else if (totalPlanned > 0 && percentage >= 50) {
      statusClass = 'blue';
      statusLabel = 'Good';
    } else if (totalPlanned > 0 && percentage >= 25) {
      statusClass = 'yellow';
      statusLabel = 'Partial';
    } else if (totalPlanned > 0 && percentage >= 1) {
      statusClass = 'red';
      statusLabel = 'Low';
    }

    return {
      dayNumber: day.dayNumber,
      weekNumber: day.weekNumber,
      date: day.date,
      totalRawTasks,
      totalPlanned,
      totalCompleted,
      percentage,
      statusClass,
      statusLabel,
      pillars
    };
  },

  computeRangeStats(daysSlice) {
    let totalPlanned = 0;
    let totalCompleted = 0;
    let activeDaysCount = 0;
    let sumDailyPct = 0;
    const pillarTotals = {};

    PILLARS_META.forEach(p => {
      pillarTotals[p.id] = { planned: 0, completed: 0, pct: 0 };
    });

    const dayDetails = daysSlice.map(d => {
      const st = this.computeDayStats(d);
      totalPlanned += st.totalPlanned;
      totalCompleted += st.totalCompleted;
      if (st.totalPlanned > 0) {
        activeDaysCount++;
        sumDailyPct += st.percentage;
      }
      PILLARS_META.forEach(p => {
        pillarTotals[p.id].planned += st.pillars[p.id].planned;
        pillarTotals[p.id].completed += st.pillars[p.id].completed;
      });
      return st;
    });

    PILLARS_META.forEach(p => {
      const pt = pillarTotals[p.id];
      pt.pct = pt.planned > 0 ? Math.round((pt.completed / pt.planned) * 100) : 0;
    });

    const overallPct = totalPlanned > 0 ? Math.round((totalCompleted / totalPlanned) * 100) : 0;
    const avgDailyPct = activeDaysCount > 0 ? Math.round(sumDailyPct / activeDaysCount) : 0;

    return {
      totalPlanned,
      totalCompleted,
      overallPct,
      avgDailyPct,
      activeDaysCount,
      pillars: pillarTotals,
      dayDetails
    };
  },

  computeWeekStats(state, weekNum) {
    const startIdx = (weekNum - 1) * 7;
    const endIdx = Math.min(startIdx + 7, 90);
    const slice = state.days.slice(startIdx, endIdx);
    const stats = this.computeRangeStats(slice);
    return {
      weekNumber: weekNum,
      startDay: startIdx + 1,
      endDay: endIdx,
      ...stats
    };
  },

  computeAllWeeks(state) {
    const weeks = [];
    for (let w = 1; w <= 13; w++) {
      weeks.push(this.computeWeekStats(state, w));
    }
    return weeks;
  },

  computeMonthlyStats(state) {
    const m1 = this.computeRangeStats(state.days.slice(0, 30));
    const m2 = this.computeRangeStats(state.days.slice(30, 60));
    const m3 = this.computeRangeStats(state.days.slice(60, 90));
    return [
      { month: 1, label: 'Month 1 (Days 1–30)', ...m1 },
      { month: 2, label: 'Month 2 (Days 31–60)', ...m2 },
      { month: 3, label: 'Month 3 (Days 61–90)', ...m3 }
    ];
  },

  computeDashboardSummary(state) {
    const allStats = this.computeRangeStats(state.days);
    const weeks = this.computeAllWeeks(state);
    const months = this.computeMonthlyStats(state);

    let daysCompleted = 0;
    let currentStreak = 0;
    let runningStreak = 0;

    allStats.dayDetails.forEach(d => {
      if (d.totalPlanned > 0 && d.percentage >= 80) {
        daysCompleted++;
        runningStreak++;
        if (runningStreak > currentStreak) currentStreak = runningStreak;
      } else if (d.totalPlanned > 0 && d.percentage < 80) {
        runningStreak = 0;
      }
    });

    const firstHalf = this.computeRangeStats(state.days.slice(0, 45));
    const secondHalf = this.computeRangeStats(state.days.slice(45, 90));
    const pillarTrends = {};
    PILLARS_META.forEach(p => {
      const delta = secondHalf.pillars[p.id].pct - firstHalf.pillars[p.id].pct;
      pillarTrends[p.id] = delta;
    });

    const activePillars = PILLARS_META.map(p => ({
      id: p.id,
      name: p.name,
      ...allStats.pillars[p.id]
    })).filter(p => p.planned > 0);

    activePillars.sort((a, b) => b.pct - a.pct);
    const strongestPillar = activePillars[0] || null;
    const weakestPillar = activePillars.length > 0 ? activePillars[activePillars.length - 1] : null;

    const activeWeeks = weeks.filter(w => w.totalPlanned > 0);
    activeWeeks.sort((a, b) => b.overallPct - a.overallPct);
    const bestWeek = activeWeeks[0] || null;

    return {
      totalDays: 90,
      daysCompleted,
      totalTasksCompleted: allStats.totalCompleted,
      totalTasksPlanned: allStats.totalPlanned,
      overallCompletionPct: allStats.overallPct,
      avgDailyCompletionPct: allStats.avgDailyPct,
      currentWeek: Math.ceil(state.selectedDay / 7),
      currentStreak,
      pillars: allStats.pillars,
      pillarTrends,
      months,
      weeks,
      strongestPillar,
      weakestPillar,
      bestWeek,
      dayDetails: allStats.dayDetails
    };
  }
};
