const riyadhDay = () => new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Riyadh', year: 'numeric', month: '2-digit', day: '2-digit'
}).format(new Date());

const boundsForDay = day => {
  const start = new Date(day + 'T00:00:00+03:00');
  const workdayEnd = new Date(day + 'T19:00:00+03:00');
  const end = new Date(Math.min(Date.now(), workdayEnd.getTime()));
  return { start: start.toISOString(), end: end.toISOString(), endAt: end };
};

async function first(db, sql, ...values) {
  try { return await db.prepare(sql).bind(...values).first() || {}; }
  catch (error) { return { unavailable: true, error: String(error?.message || error).slice(0, 120) }; }
}
async function all(db, sql, ...values) {
  try { return (await db.prepare(sql).bind(...values).all()).results || []; }
  catch (error) { return [{ unavailable: true, error: String(error?.message || error).slice(0, 120) }]; }
}
const count = row => Number(row?.n) || 0;
const statusCounts = rows => Object.fromEntries(rows.filter(x => !x.unavailable).map(x => [String(x.status || x.kind || 'غير محدد'), Number(x.n) || 0]));

export async function prepareReport(env, day) {
  const { start, end, endAt } = boundsForDay(day);
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS assistant_daily_reports (
    report_date TEXT PRIMARY KEY,
    generated_at TEXT NOT NULL,
    report_json TEXT NOT NULL
  )`).run();

  const [
    activeStaff, activeManagers, activeEmployees, departments,
    newTasks, taskStates, completedTasks, legacyOrders, legacyOrderStates, legacyOrderTotals,
    attendanceStates, leaveRequests, leaveStates, financeRows, financeTotals,
    activityRows, suggestions, reviews, featureRequests, invoices,
    payrollPayments, payrollDeductions, newFiles, notifications
  ] = await Promise.all([
    first(env.DB, "SELECT COUNT(*) n FROM users WHERE role IN ('manager','assistant_manager','employee') AND active=1 AND id NOT IN (SELECT user_id FROM staff_terminations)"),
    first(env.DB, "SELECT COUNT(*) n FROM users WHERE role IN ('manager','assistant_manager') AND active=1 AND id NOT IN (SELECT user_id FROM staff_terminations)"),
    first(env.DB, "SELECT COUNT(*) n FROM users WHERE role='employee' AND active=1 AND id NOT IN (SELECT user_id FROM staff_terminations)"),
    all(env.DB, "SELECT name FROM departments ORDER BY name"),
    first(env.DB, "SELECT COUNT(*) n FROM tasks WHERE created_at>=? AND created_at<?", start, end),
    all(env.DB, "SELECT status,COUNT(*) n FROM tasks GROUP BY status"),
    first(env.DB, "SELECT COUNT(*) n FROM task_completion_reviews WHERE created_at>=? AND created_at<? AND decision='اعتماد'", start, end),
    first(env.DB, "SELECT COUNT(*) n FROM orders WHERE created_at>=? AND created_at<?", start, end),
    all(env.DB, "SELECT status,COUNT(*) n FROM orders WHERE created_at>=? AND created_at<? GROUP BY status", start, end),
    first(env.DB, "SELECT COALESCE(SUM(total),0) total FROM orders WHERE created_at>=? AND created_at<?", start, end),
    all(env.DB, "SELECT kind,COUNT(*) n FROM attendance WHERE created_at>=? AND created_at<? GROUP BY kind", start, end),
    first(env.DB, "SELECT COUNT(*) n FROM leave_requests WHERE created_at>=? AND created_at<?", start, end),
    all(env.DB, "SELECT status,COUNT(*) n FROM leave_requests WHERE created_at>=? AND created_at<? GROUP BY status", start, end),
    all(env.DB, "SELECT kind,COUNT(*) n,COALESCE(SUM(amount),0) amount FROM finance_entries WHERE created_at>=? AND created_at<? GROUP BY kind", start, end),
    first(env.DB, "SELECT COALESCE(SUM(CASE WHEN kind='إيراد' THEN amount ELSE 0 END),0) income,COALESCE(SUM(CASE WHEN kind='مصروف' THEN amount ELSE 0 END),0) expenses FROM finance_entries WHERE created_at>=? AND created_at<?", start, end),
    all(env.DB, "SELECT a.message,a.created_at,u.name user_name FROM activity a LEFT JOIN users u ON u.id=a.user_id WHERE a.created_at>=? AND a.created_at<? ORDER BY a.created_at DESC LIMIT 200", start, end),
    first(env.DB, "SELECT COUNT(*) n FROM suggestions WHERE created_at>=? AND created_at<?", start, end),
    first(env.DB, "SELECT COUNT(*) n FROM staff_reviews WHERE created_at>=? AND created_at<?", start, end),
    first(env.DB, "SELECT COUNT(*) n FROM customer_feature_requests WHERE created_at>=? AND created_at<?", start, end),
    all(env.DB, "SELECT status,COUNT(*) n,COALESCE(SUM(amount),0) amount FROM invoices WHERE created_at>=? AND created_at<? GROUP BY status", start, end),
    first(env.DB, "SELECT COUNT(*) n,COALESCE(SUM(amount),0) amount FROM payroll_payments WHERE paid_at>=? AND paid_at<?", start, end),
    first(env.DB, "SELECT COUNT(*) n,COALESCE(SUM(amount),0) amount FROM payroll_deductions WHERE created_at>=? AND created_at<?", start, end),
    first(env.DB, "SELECT COUNT(*) n FROM employee_files WHERE created_at>=? AND created_at<?", start, end),
    first(env.DB, "SELECT COUNT(*) n FROM notifications WHERE created_at>=? AND created_at<?", start, end)
  ]);

  const [visitorToday, legacyVisitorToday, storeOrders, storeProducts, staffAttendance, taskAssignments] = await Promise.all([
    first(env.DB, "SELECT COUNT(DISTINCT visitor_hash) n FROM site_analytics WHERE source='store' AND event_type='view' AND created_at>=? AND created_at<?", start, end),
    first(env.DB, "SELECT COUNT(DISTINCT visitor_hash) n FROM site_analytics WHERE source='legacy' AND event_type='view' AND created_at>=? AND created_at<?", start, end),
    all(env.DB, "SELECT id,order_no,customer_name,customer_phone,total,status,payment_status,items_json,created_at FROM store_orders WHERE created_at>=? AND created_at<? ORDER BY created_at DESC", start, end),
    all(env.DB, "SELECT id,wholesale_price FROM store_products"),
    all(env.DB, `SELECT u.id,u.name,u.role,d.name department_name,
      (SELECT a.kind FROM attendance a WHERE a.user_id=u.id AND a.created_at>=? AND a.created_at<? ORDER BY a.created_at DESC LIMIT 1) attendance_kind,
      (SELECT a.created_at FROM attendance a WHERE a.user_id=u.id AND a.created_at>=? AND a.created_at<? ORDER BY a.created_at DESC LIMIT 1) attendance_at
      FROM users u LEFT JOIN departments d ON d.id=u.department_id
      WHERE u.active=1 AND u.role IN ('deputy_ceo','manager','assistant_manager','employee')
      AND u.id NOT IN (SELECT user_id FROM staff_terminations)
      ORDER BY COALESCE(d.name,'غير محدد'),CASE u.role WHEN 'deputy_ceo' THEN 0 WHEN 'manager' THEN 1 WHEN 'assistant_manager' THEN 2 ELSE 3 END,u.name`, start, end, start, end),
    all(env.DB, `SELECT t.id,t.assignee_id,t.title,t.description,t.status,t.created_at,
      assignee.name assignee_name,assigner.name assigned_by_name
      FROM tasks t
      LEFT JOIN users assignee ON assignee.id=t.assignee_id
      LEFT JOIN users assigner ON assigner.id=t.assigned_by
      ORDER BY t.created_at DESC`)
  ]);

  const storeCostById = new Map(storeProducts.filter(x => !x.unavailable).map(x => [x.id, x.wholesale_price === null ? null : Number(x.wholesale_price)]));
  let storeCompletedValue=0,storeCollectedValue=0,storeEstimatedGrossProfit=0,storeKnownCostOrders=0,storeMissingCostItems=0;
  const storeOrderStatuses={};
  for(const order of storeOrders.filter(x=>!x.unavailable)){
    storeOrderStatuses[order.status]=(storeOrderStatuses[order.status]||0)+1;
    if(order.status==='مكتمل')storeCompletedValue+=Number(order.total)||0;
    if(order.payment_status==='مدفوع'||order.payment_status==='paid'||order.payment_status==='محصل')storeCollectedValue+=Number(order.total)||0;
    if(order.status==='مكتمل'){
      let items=[];try{items=JSON.parse(order.items_json||'[]')}catch{}
      let cost=0,complete=true;
      for(const item of items){const unit=Object.prototype.hasOwnProperty.call(item,'wholesale_price')?(item.wholesale_price===null?null:Number(item.wholesale_price)):storeCostById.get(item.id);if(unit===null||unit===undefined||!Number.isFinite(unit)){complete=false;storeMissingCostItems++;}else cost+=unit*Number(item.quantity||0);}
      if(complete){storeEstimatedGrossProfit+=(Number(order.total)||0)-cost;storeKnownCostOrders++;}
    }
  }

  const assignmentGroups = new Map();
  for (const task of taskAssignments.filter(x => !x.unavailable)) {
    const person = task.assignee_name || 'غير محدد';
    const personKey = task.assignee_id || 'unassigned';
    if (!assignmentGroups.has(personKey)) assignmentGroups.set(personKey, { id: personKey, person, total: 0, assigned_today: 0 });
    const group = assignmentGroups.get(personKey);
    group.total++;
    if (task.created_at >= start && task.created_at < end) group.assigned_today++;
  }

  const report = {
    date: day, timezone: 'Asia/Riyadh', period: '00:00–' + new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Riyadh', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(endAt) + ' Saudi time',
    generated_at: new Date().toISOString(),
    company: {
      active_staff: count(activeStaff), active_managers: count(activeManagers),
      active_employees: count(activeEmployees),
      staff_by_department: staffAttendance.filter(x => !x.unavailable).map(x => ({id:x.id,name:x.name,role:x.role,department:x.department_name||'غير محدد',attendance_status:x.attendance_kind==='حضور'?'حاضر':x.attendance_kind==='انصراف'?'انصرف':x.attendance_kind==='غياب'?'غائب':'لم يسجل حركة',attendance_at:x.attendance_at||null})),
      departments: departments.filter(x => !x.unavailable).map(x => x.name)
    },
    tasks: {
      created_today: count(newTasks), completed_and_approved_today: count(completedTasks),
      current_status_counts: statusCounts(taskStates),
      assignments_total: taskAssignments.filter(x => !x.unavailable).length,
      assignments_by_person: [...assignmentGroups.values()].sort((a,b) => b.total-a.total || a.person.localeCompare(b.person, 'ar')),
      assignments: taskAssignments.filter(x => !x.unavailable).map(x => ({
        id:x.id, assignee_id:x.assignee_id || null, title:x.title || 'مهمة دون عنوان', description:x.description || '',
        status:x.status || 'غير محدد', created_at:x.created_at || null,
        assignee_name:x.assignee_name || 'غير محدد',
        assigned_by_name:x.assigned_by_name || 'غير مسجل'
      }))
    },
    orders: {
      source: 'new_store',
      created_today: storeOrders.filter(x=>!x.unavailable).length,
      completed_today: storeOrders.filter(x=>!x.unavailable&&x.status==='مكتمل').length,
      completed_value_today: storeCompletedValue,
      collected_value_today: storeCollectedValue,
      estimated_gross_profit_today: storeEstimatedGrossProfit,
      orders_with_known_wholesale_cost_today: storeKnownCostOrders,
      missing_wholesale_cost_items_today: storeMissingCostItems,
      status_counts_today: storeOrderStatuses
    },
    legacy_orders: {
      source: 'legacy_system_history_only',
      created_today: count(legacyOrders),
      total_value_today: Number(legacyOrderTotals?.total)||0,
      status_counts_today: statusCounts(legacyOrderStates)
    },
    attendance: { movements_by_type: statusCounts(attendanceStates) },
    leaves: { requests_today: count(leaveRequests), status_counts_today: statusCounts(leaveStates) },
    visitors: { new_store_unique_today: count(visitorToday), legacy_unique_today: count(legacyVisitorToday) },
    finance: {
      income_today: Number(financeTotals?.income) || 0,
      expenses_today: Number(financeTotals?.expenses) || 0,
      net_today: (Number(financeTotals?.income)||0)-(Number(financeTotals?.expenses)||0),
      entries_by_type: financeRows.filter(x => !x.unavailable).map(x => ({
        type: x.kind, count: Number(x.n) || 0, amount: Number(x.amount) || 0
      }))
    },
    operations: {
      activity_count: activityRows.filter(x => !x.unavailable).length,
      activity: activityRows.filter(x => !x.unavailable),
      suggestions_today: count(suggestions), staff_reviews_today: count(reviews),
      customer_feature_requests_today: count(featureRequests),
      invoices_by_status_today: invoices.filter(x => !x.unavailable).map(x => ({
        status: x.status, count: Number(x.n) || 0, amount: Number(x.amount) || 0
      })),
      payroll_payments_today: { count: count(payrollPayments), amount: Number(payrollPayments?.amount) || 0 },
      payroll_deductions_today: { count: count(payrollDeductions), amount: Number(payrollDeductions?.amount) || 0 },
      employee_files_added_today: count(newFiles),
      notifications_created_today: count(notifications)
    }
  };

  await env.DB.prepare(`INSERT INTO assistant_daily_reports(report_date,generated_at,report_json)
    VALUES(?,?,?) ON CONFLICT(report_date) DO UPDATE SET
    generated_at=excluded.generated_at, report_json=excluded.report_json`)
    .bind(day, report.generated_at, JSON.stringify(report)).run();
  return report;
}

export default {
  async scheduled(controller, env, ctx) {
    // Cron: 16:00 UTC = 19:00 Asia/Riyadh, every day.
    const day = riyadhDay();
    ctx.waitUntil(prepareReport(env, day).catch(error => {
      console.error('SFV daily executive report failed:', error?.stack || error);
      throw error;
    }));
  },
  async fetch(request, env) {
    if (new URL(request.url).pathname !== '/health') {
      return new Response('Not found', { status: 404 });
    }
    return Response.json({ ok: true, service: 'SFV daily executive reports', schedule: '0 16 * * *', timezone: 'Asia/Riyadh' });
  }
};
