const USERS = [
    { username: "teacher", password: "admin123", role: "teacher" },
    { username: "student1", password: "1234", role: "student" },
    { username: "student2", password: "1234", role: "student" },
    { username: "student3", password: "1234", role: "student" },
    { username: "student4", password: "1234", role: "student" },
     { username:"student5", password: "1234", role: "student" },
    { username: "student6", password: "1234", role: "student" },
    { username: "student7", password: "1234", role: "student" },
    { username: "student8", password: "1234", role: "student" },
     { username: "student9", password: "1234", role: "student" },
    { username: "student10", password: "1234", role: "student" },
    { username: "student11", password: "1234", role: "student" }
];



const STORAGE_KEYS = {
    students: "students",
    user: "currentUser",
    role: "currentRole",
    goals: "studentGoals"
};

const page = document.body.dataset.page;
let records = getRecords();
let filteredRecords = [];
let charts = {};

document.addEventListener("DOMContentLoaded", () => {
    if (page === "login") initLogin();
    if (page === "student") initDashboard("student");
    if (page === "teacher") initDashboard("teacher");
});

function initLogin() {
    const form = document.getElementById("loginForm");
    const roleCards = document.querySelectorAll(".role-card");
    const loginRole = document.getElementById("loginRole");
    const title = document.getElementById("loginTitle");
    const username = document.getElementById("username");
    const message = document.getElementById("loginMessage");
    const password = document.getElementById("password");
    const togglePassword = document.getElementById("togglePassword");
    const loadDemoData = document.getElementById("loadDemoData");

    roleCards.forEach(card => {
        card.addEventListener("click", () => {
            const role = card.dataset.role;
            roleCards.forEach(item => item.classList.toggle("active", item === card));
            loginRole.value = role;
            title.textContent = role === "teacher" ? "Teacher login" : "Student login";
            username.placeholder = role === "teacher" ? "teacher" : "student1";
            username.value = "";
            password.value = "";
            message.textContent = "";
            message.className = "form-message";
        });
    });

    togglePassword.addEventListener("click", () => {
        const isHidden = password.type === "password";
        password.type = isHidden ? "text" : "password";
        togglePassword.textContent = isHidden ? "Hide" : "Show";
    });

    loadDemoData.addEventListener("click", () => {
        seedDemoData();
        showMessage(message, "Demo analytics data loaded. Login as teacher to view the full dashboard.", "success");
    });

    form.addEventListener("submit", event => {
        event.preventDefault();
        const selectedRole = loginRole.value;
        const usernameValue = username.value.trim();
        const enteredPassword = password.value.trim();

        if (!usernameValue || !enteredPassword) {
            showMessage(message, "Please enter both username and password.", "error");
            return;
        }

        const user = USERS.find(item =>
            item.username === usernameValue &&
            item.password === enteredPassword &&
            item.role === selectedRole
        );

        if (!user) {
            showMessage(message, `Invalid ${selectedRole} login details. Check the selected portal.`, "error");
            return;
        }

        localStorage.setItem(STORAGE_KEYS.user, user.username);
        localStorage.setItem(STORAGE_KEYS.role, user.role);
        window.location.href = user.role === "teacher" ? "teacher.html" : "student.html";
    });
}

function initDashboard(expectedRole) {
    const currentUser = localStorage.getItem(STORAGE_KEYS.user);
    const currentRole = localStorage.getItem(STORAGE_KEYS.role);

    if (!currentUser || currentRole !== expectedRole) {
        window.location.href = "index.html";
        return;
    }

    document.getElementById("logoutButton").addEventListener("click", logout);
    document.getElementById("exportButton").addEventListener("click", exportCsv);
    document.getElementById("studentForm").addEventListener("submit", saveRecord);
    document.getElementById("cancelEditButton").addEventListener("click", clearForm);

    if (expectedRole === "teacher") {
        document.getElementById("searchInput").addEventListener("input", renderDashboard);
        document.getElementById("gradeFilter").addEventListener("change", renderDashboard);
        document.getElementById("classFilter").addEventListener("change", renderDashboard);
    }

    if (expectedRole === "student") initGoalTracker();
    renderDashboard();
}

function getVisibleRecords() {
    const currentUser = localStorage.getItem(STORAGE_KEYS.user);
    const currentRole = localStorage.getItem(STORAGE_KEYS.role);

    let visible = currentRole === "teacher"
        ? [...records]
        : records.filter(record => record.user === currentUser);

    if (currentRole === "teacher") {
        const search = document.getElementById("searchInput").value.trim().toLowerCase();
        const grade = document.getElementById("gradeFilter").value;
        const className = document.getElementById("classFilter").value;

        visible = visible.filter(record => {
            const searchable = `${record.name} ${record.email} ${record.studentClass} ${record.subject}`.toLowerCase();
            return (!search || searchable.includes(search)) &&
                (!grade || record.grade === grade) &&
                (!className || record.studentClass === className);
        });
    }

    return visible;
}

function renderDashboard() {
    normalizeRecords();
    populateClassFilter();
    filteredRecords = getVisibleRecords();
    renderStats(filteredRecords);
    renderTable(filteredRecords);
    renderInsights(filteredRecords);
    renderBadges(filteredRecords);
    renderLeaderboard(filteredRecords);
    renderCharts(filteredRecords);
    updateGoalProgress(filteredRecords);
}

function renderStats(list) {
    const currentRole = localStorage.getItem(STORAGE_KEYS.role);
    const marks = list.map(record => Number(record.marks));
    const average = marks.length ? Math.round(marks.reduce((sum, mark) => sum + mark, 0) / marks.length) : 0;
    const best = marks.length ? Math.max(...marks) : 0;
    const attendance = list.length ? Math.round(list.reduce((sum, record) => sum + Number(record.attendance), 0) / list.length) : 0;
    const weakStudents = groupByStudent(list).filter(student => student.averageMarks < 50 || student.averageAttendance < 65).length;

    if (currentRole === "teacher") {
        animateCounter("totalRecords", groupByStudent(list).length);
        animateCounter("averageMarks", average);
        animateCounter("bestScore", weakStudents);
        animateCounter("excellentCount", attendance);
        return;
    }

    animateCounter("totalRecords", list.length);
    animateCounter("averageMarks", average);
    animateCounter("bestScore", best);
    document.getElementById("overallGrade").textContent = list.length ? calculateGrade(average) : "-";
}

function renderTable(list) {
    const table = document.getElementById("recordsTable");
    const empty = document.getElementById("tableEmpty");

    table.innerHTML = "";
    empty.hidden = list.length > 0;

    list.forEach(record => {
        const risk = calculateRisk(record.marks, record.attendance);
        const row = document.createElement("tr");
        row.innerHTML = `
            <td data-label="Name">${escapeHtml(record.name)}</td>
            <td data-label="Email">${escapeHtml(record.email)}</td>
            <td data-label="Class">${escapeHtml(record.studentClass)}</td>
            <td data-label="Subject">${escapeHtml(record.subject)}</td>
            <td data-label="Marks"><strong>${record.marks}</strong></td>
            <td data-label="Attendance">${record.attendance}%</td>
            <td data-label="Grade"><span class="grade-pill ${getGradeClass(record.grade)}">${record.grade}</span></td>
            <td data-label="Risk"><span class="risk-badge ${risk.className}">${risk.label}</span></td>
            <td data-label="Actions">
                <div class="row-actions">
                    <button type="button" class="mini-button" data-action="edit" data-id="${record.id}">Edit</button>
                    <button type="button" class="mini-button danger" data-action="delete" data-id="${record.id}">Delete</button>
                </div>
            </td>
        `;
        table.appendChild(row);
    });

    table.querySelectorAll("button").forEach(button => {
        button.addEventListener("click", () => {
            const action = button.dataset.action;
            const id = button.dataset.id;
            if (action === "edit") startEdit(id);
            if (action === "delete") deleteRecord(id);
        });
    });
}

function saveRecord(event) {
    event.preventDefault();

    const message = document.getElementById("formMessage");
    const id = document.getElementById("editId").value;
    const name = document.getElementById("name").value.trim();
    const email = document.getElementById("email").value.trim();
    const studentClass = document.getElementById("className").value.trim();
    const subject = document.getElementById("subject").value.trim();
    const marks = Number(document.getElementById("marks").value);
    const attendance = Number(document.getElementById("attendance").value);

    if (!name || !email || !studentClass || !subject || Number.isNaN(marks) || Number.isNaN(attendance)) {
        showMessage(message, "Fill all fields before saving.", "error");
        return;
    }

    if (!email.includes("@") || !email.includes(".")) {
        showMessage(message, "Enter a valid email address.", "error");
        return;
    }

    if (!isValidPercent(marks) || !isValidPercent(attendance)) {
        showMessage(message, "Marks and attendance must be between 0 and 100.", "error");
        return;
    }

    const currentUser = localStorage.getItem(STORAGE_KEYS.user);
    const currentRole = localStorage.getItem(STORAGE_KEYS.role);
    const grade = calculateGrade(marks);

    if (id) {
        records = records.map(record => record.id === id
            ? { ...record, name, email, studentClass, subject, marks, attendance, grade }
            : record
        );
        showMessage(message, "Record updated successfully.", "success");
    } else {
        records.push({
            id: makeId(),
            user: currentRole === "teacher" ? email : currentUser,
            name,
            email,
            studentClass,
            subject,
            marks,
            attendance,
            grade,
            createdAt: new Date().toISOString()
        });
        showMessage(message, "Record added successfully.", "success");
    }

    saveRecords();
    clearForm(false);
    renderDashboard();
}

function startEdit(id) {
    const record = records.find(item => item.id === id);
    if (!record) return;

    document.getElementById("editId").value = record.id;
    document.getElementById("name").value = record.name;
    document.getElementById("email").value = record.email;
    document.getElementById("className").value = record.studentClass;
    document.getElementById("subject").value = record.subject;
    document.getElementById("marks").value = record.marks;
    document.getElementById("attendance").value = record.attendance;
    document.getElementById("saveRecordButton").textContent = "Save Changes";
    document.getElementById("cancelEditButton").hidden = false;
    document.getElementById("studentForm").scrollIntoView({ behavior: "smooth", block: "center" });
}

function deleteRecord(id) {
    const record = records.find(item => item.id === id);
    if (!record) return;

    const confirmed = confirm(`Delete ${record.name}'s ${record.subject} record?`);
    if (!confirmed) return;

    records = records.filter(item => item.id !== id);
    saveRecords();
    renderDashboard();
}

function clearForm(clearMessage = true) {
    document.getElementById("studentForm").reset();
    document.getElementById("editId").value = "";
    document.getElementById("saveRecordButton").textContent = page === "student" ? "Add Record" : "Save Changes";
    if (page === "student") document.getElementById("cancelEditButton").hidden = true;
    if (clearMessage) document.getElementById("formMessage").textContent = "";
}

function renderInsights(list) {
    const insightList = document.getElementById("insightList");
    const riskMeter = document.getElementById("riskMeter");
    const riskBadge = document.getElementById("riskBadge");
    if (!insightList || !riskMeter || !riskBadge) return;

    insightList.innerHTML = "";

    if (!list.length) {
        riskMeter.style.width = "0%";
        riskBadge.textContent = "No data";
        riskBadge.className = "risk-badge";
        addInsight("Add records to generate AI-style academic insights.");
        addInsight("The system will detect weak subjects, attendance risk, badges, and action plans.");
        return;
    }

    const average = getAverage(list, "marks");
    const attendance = getAverage(list, "attendance");
    const weakestSubject = getWeakestSubject(list);
    const riskScore = getOverallRiskScore(list);
    const risk = getRiskFromScore(riskScore);

    riskMeter.style.width = `${riskScore}%`;
    riskBadge.textContent = risk.label;
    riskBadge.className = `risk-badge ${risk.className}`;

    generateRecommendations(list, average, attendance, weakestSubject).forEach(addInsight);

    function addInsight(text) {
        const item = document.createElement("li");
        item.textContent = text;
        insightList.appendChild(item);
    }
}

function generateRecommendations(list, average, attendance, weakestSubject) {
    const lowSubjects = summarizeBySubject(list).filter(item => item.averageMarks < 70);
    const weakStudents = groupByStudent(list).filter(student => student.averageMarks < 60 || student.averageAttendance < 70);

    if (page === "teacher") {
        const recommendations = [
            `Class average is ${average}%. ${average < 70 ? "Conduct a focused revision session this week." : "Maintain practice with weekly quizzes."}`,
            `Average attendance is ${attendance}%. ${attendance < 75 ? "Contact low-attendance students before the next assessment." : "Attendance is stable for the current batch."}`
        ];

        if (weakestSubject) recommendations.push(`Conduct revision for ${weakestSubject.subject}; current subject average is ${weakestSubject.averageMarks}%.`);
        if (weakStudents[0]) recommendations.push(`${weakStudents[0].name} needs mentoring based on marks and attendance risk.`);
        if (lowSubjects[0]) recommendations.push(`Assign extra practice problems for ${lowSubjects[0].subject}.`);
        return recommendations;
    }

    const recommendations = [
        `Your average is ${average}%. ${average < 70 ? "Create a 7-day revision plan for weaker subjects." : "Keep solving previous year questions to protect your score."}`,
        `Your attendance average is ${attendance}%. ${attendance < 75 ? "Improve attendance to reduce academic risk." : "Attendance is supporting your performance well."}`
    ];

    if (weakestSubject) recommendations.push(`Student should improve ${weakestSubject.subject} practice; current score is ${weakestSubject.averageMarks}%.`);
    if (lowSubjects[0]) recommendations.push(`Revise ${lowSubjects[0].subject} with topic-wise notes and mock tests.`);
    return recommendations;
}

function renderBadges(list) {
    const badgeGrid = document.getElementById("badgeGrid");
    if (!badgeGrid) return;

    const students = page === "teacher" ? groupByStudent(list) : groupByStudent(list).slice(0, 1);
    const badges = [];

    students.forEach(student => {
        if (student.averageMarks >= 85) badges.push(makeBadge("Top Performer", student.name, "Average marks above 85%"));
        if (student.averageAttendance >= 95) badges.push(makeBadge("Perfect Attendance", student.name, "Attendance above 95%"));
        if (student.records.length >= 3 && student.averageMarks >= 75) badges.push(makeBadge("Fast Learner", student.name, "Consistent multi-subject performance"));
        if (student.lowestMarks < 60 && student.highestMarks - student.lowestMarks >= 25) badges.push(makeBadge("Rising Star", student.name, "Strong improvement potential detected"));
    });

    badgeGrid.innerHTML = "";
    (badges.length ? badges.slice(0, 8) : [makeBadge("No Badge Yet", "Keep going", "Add more records to unlock achievements")])
        .forEach(badge => {
            const card = document.createElement("article");
            card.className = "achievement-card";
            card.innerHTML = `<strong>${badge.title}</strong><span>${badge.student}</span><small>${badge.reason}</small>`;
            badgeGrid.appendChild(card);
        });
}

function renderLeaderboard(list) {
    const leaderboard = document.getElementById("leaderboardList");
    if (!leaderboard) return;

    const students = groupByStudent(list)
        .sort((a, b) => b.averageMarks - a.averageMarks || b.averageAttendance - a.averageAttendance)
        .slice(0, 5);

    leaderboard.innerHTML = "";

    if (!students.length) {
        leaderboard.innerHTML = '<li class="leaderboard-empty">No leaderboard data yet.</li>';
        return;
    }

    students.forEach((student, index) => {
        const item = document.createElement("li");
        item.innerHTML = `
            <span class="rank">#${index + 1}</span>
            <strong>${escapeHtml(student.name)}</strong>
            <small>${student.averageMarks}% avg | ${student.averageAttendance}% attendance</small>
        `;
        leaderboard.appendChild(item);
    });
}

function initGoalTracker() {
    const form = document.getElementById("goalForm");
    if (!form) return;

    const goals = getGoals();
    const currentUser = localStorage.getItem(STORAGE_KEYS.user);
    const input = document.getElementById("goalInput");
    input.value = goals[currentUser] || "";

    form.addEventListener("submit", event => {
        event.preventDefault();
        const target = Number(input.value);
        if (!isValidPercent(target) || target === 0) return;
        goals[currentUser] = target;
        localStorage.setItem(STORAGE_KEYS.goals, JSON.stringify(goals));
        updateGoalProgress(filteredRecords);
    });
}

function updateGoalProgress(list) {
    const progressBar = document.getElementById("goalProgressBar");
    const progressText = document.getElementById("goalProgressText");
    if (!progressBar || !progressText) return;

    const goals = getGoals();
    const currentUser = localStorage.getItem(STORAGE_KEYS.user);
    const target = Number(goals[currentUser]) || 100;
    const average = getAverage(list, "marks");
    const progress = target ? Math.min(100, Math.round((average / target) * 100)) : 0;

    progressBar.style.width = `${progress}%`;
    progressText.textContent = `${progress}% of ${target}% target`;
}

function renderCharts(list) {
    if (!window.Chart) {
        document.querySelectorAll("canvas").forEach(canvas => {
            const empty = canvas.parentElement.querySelector(".empty-state");
            if (empty) empty.hidden = false;
        });
        return;
    }

    renderMainChart(list);
    renderPieChart(list);
    renderLineChart(list);
}

function renderMainChart(list) {
    const canvas = document.getElementById("performanceChart");
    const empty = document.getElementById("chartEmpty");
    if (!canvas) return;

    if (empty) empty.hidden = list.length > 0;
    const source = page === "teacher" ? summarizeBySubject(list) : list;
    const labels = source.map(item => item.subject);
    const data = source.map(item => page === "teacher" ? item.averageMarks : item.marks);

    createChart("performance", canvas, {
        type: "bar",
        data: {
            labels,
            datasets: [{
                label: page === "teacher" ? "Subject average" : "Subject marks",
                data,
                backgroundColor: "rgba(88, 166, 255, 0.72)",
                borderColor: "#58a6ff",
                borderWidth: 1,
                borderRadius: 8
            }]
        },
        options: chartOptions()
    });
}

function renderPieChart(list) {
    const canvas = document.getElementById("attendanceChart");
    if (!canvas) return;

    let labels;
    let data;

    if (page === "teacher") {
        const riskCounts = ["Low Risk", "Medium Risk", "High Risk"].map(label =>
            list.filter(record => calculateRisk(record.marks, record.attendance).label === label).length
        );
        labels = ["Low Risk", "Medium Risk", "High Risk"];
        data = riskCounts;
    } else {
        const attendance = getAverage(list, "attendance");
        labels = ["Present", "Absent"];
        data = [attendance, Math.max(0, 100 - attendance)];
    }

    createChart("attendance", canvas, {
        type: "pie",
        data: {
            labels,
            datasets: [{
                data,
                backgroundColor: ["#41d394", "#f1b74a", "#ff6b6b"],
                borderColor: "#17191d",
                borderWidth: 2
            }]
        },
        options: chartOptions({ legend: true })
    });
}

function renderLineChart(list) {
    const canvas = document.getElementById("trendChart");
    if (!canvas) return;

    const source = page === "teacher" ? summarizeBySubject(list) : [...list].sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
    const labels = source.map(item => item.subject);
    const data = source.map(item => page === "teacher" ? item.averageMarks : item.marks);

    createChart("trend", canvas, {
        type: "line",
        data: {
            labels,
            datasets: [{
                label: page === "teacher" ? "Average marks" : "Marks trend",
                data,
                fill: true,
                tension: 0.38,
                backgroundColor: "rgba(65, 211, 148, 0.13)",
                borderColor: "#41d394",
                pointBackgroundColor: "#41d394",
                pointRadius: 4
            }]
        },
        options: chartOptions()
    });
}

function createChart(key, canvas, config) {
    if (charts[key]) charts[key].destroy();
    charts[key] = new Chart(canvas, config);
}

function chartOptions(settings = {}) {
    return {
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 900, easing: "easeOutQuart" },
        plugins: {
            legend: {
                display: Boolean(settings.legend),
                labels: { color: "#edf2f7" }
            }
        },
        scales: settings.legend ? {} : {
            x: {
                ticks: { color: "#aab6c5" },
                grid: { color: "rgba(170, 182, 197, 0.08)" }
            },
            y: {
                beginAtZero: true,
                max: 100,
                ticks: { color: "#aab6c5" },
                grid: { color: "rgba(170, 182, 197, 0.1)" }
            }
        }
    };
}

function groupByStudent(list) {
    const map = new Map();

    list.forEach(record => {
        const key = record.user || record.email;
        if (!map.has(key)) {
            map.set(key, {
                key,
                name: record.name,
                email: record.email,
                records: []
            });
        }
        map.get(key).records.push(record);
    });

    return [...map.values()].map(student => {
        const marks = student.records.map(record => Number(record.marks));
        const attendance = student.records.map(record => Number(record.attendance));
        return {
            ...student,
            averageMarks: Math.round(marks.reduce((sum, mark) => sum + mark, 0) / marks.length),
            averageAttendance: Math.round(attendance.reduce((sum, item) => sum + item, 0) / attendance.length),
            highestMarks: Math.max(...marks),
            lowestMarks: Math.min(...marks)
        };
    });
}

function summarizeBySubject(list) {
    const map = new Map();

    list.forEach(record => {
        if (!map.has(record.subject)) map.set(record.subject, []);
        map.get(record.subject).push(record);
    });

    return [...map.entries()].map(([subject, items]) => ({
        subject,
        averageMarks: getAverage(items, "marks"),
        averageAttendance: getAverage(items, "attendance")
    })).sort((a, b) => b.averageMarks - a.averageMarks);
}

function getWeakestSubject(list) {
    return summarizeBySubject(list).sort((a, b) => a.averageMarks - b.averageMarks)[0];
}

function getAverage(list, key) {
    if (!list.length) return 0;
    return Math.round(list.reduce((sum, item) => sum + Number(item[key]), 0) / list.length);
}

function getOverallRiskScore(list) {
    if (!list.length) return 0;
    const average = getAverage(list, "marks");
    const attendance = getAverage(list, "attendance");
    const weakRatio = list.filter(record => Number(record.marks) < 40 || Number(record.attendance) < 60).length / list.length;
    return Math.min(100, Math.round((100 - average) * 0.48 + (100 - attendance) * 0.32 + weakRatio * 20));
}

function calculateRisk(marks, attendance) {
    const score = Math.round((100 - Number(marks)) * 0.62 + (100 - Number(attendance)) * 0.38);
    return getRiskFromScore(score);
}

function getRiskFromScore(score) {
    if (score >= 62) return { label: "High Risk", className: "risk-high" };
    if (score >= 34) return { label: "Medium Risk", className: "risk-medium" };
    return { label: "Low Risk", className: "risk-low" };
}

function populateClassFilter() {
    const classFilter = document.getElementById("classFilter");
    if (!classFilter) return;

    const current = classFilter.value;
    const classes = [...new Set(records.map(record => record.studentClass).filter(Boolean))].sort();

    classFilter.innerHTML = '<option value="">All classes</option>';
    classes.forEach(className => {
        const option = document.createElement("option");
        option.value = className;
        option.textContent = className;
        classFilter.appendChild(option);
    });
    classFilter.value = classes.includes(current) ? current : "";
}

function exportCsv() {
    const list = filteredRecords.length ? filteredRecords : getVisibleRecords();
    if (!list.length) {
        alert("No records available to export.");
        return;
    }

    const header = ["Name", "Email", "Class", "Subject", "Marks", "Attendance", "Grade", "Risk"];
    const rows = list.map(record => {
        const risk = calculateRisk(record.marks, record.attendance);
        return [record.name, record.email, record.studentClass, record.subject, record.marks, record.attendance, record.grade, risk.label];
    });
    const csv = [header, ...rows]
        .map(row => row.map(value => `"${String(value).replaceAll('"', '""')}"`).join(","))
        .join("\n");

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `stuper-ai-report-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(link.href);
}

function calculateGrade(marks) {
    if (marks >= 90) return "Excellent";
    if (marks >= 70) return "Good";
    if (marks >= 40) return "Average";
    return "Needs Focus";
}

function getGradeClass(grade) {
    return grade.toLowerCase().replaceAll(" ", "-");
}

function getRecords() {
    try {
        return JSON.parse(localStorage.getItem(STORAGE_KEYS.students)) || [];
    } catch {
        return [];
    }
}

function getGoals() {
    try {
        return JSON.parse(localStorage.getItem(STORAGE_KEYS.goals)) || {};
    } catch {
        return {};
    }
}

function saveRecords() {
    localStorage.setItem(STORAGE_KEYS.students, JSON.stringify(records));
}

function normalizeRecords() {
    let changed = false;

    records = records.map(record => {
        const marks = Number(record.marks) || 0;
        const attendance = record.attendance === undefined ? 85 : Number(record.attendance) || 0;
        const normalized = {
            id: record.id || makeId(),
            user: record.user || record.email || "student1",
            name: record.name || "",
            email: record.email || "",
            studentClass: record.studentClass || record.class || "",
            subject: record.subject || "",
            marks,
            attendance,
            grade: calculateGrade(marks),
            createdAt: record.createdAt || new Date().toISOString()
        };

        if (!record.id || record.grade !== normalized.grade || record.attendance === undefined || record.studentClass !== normalized.studentClass) changed = true;
        return normalized;
    });

    if (changed) saveRecords();
}

function seedDemoData() {
    const demo = [
        ["student1", "Aarav Sharma", "aarav@example.com", "BCA Final Year", "DBMS", 88, 96],
        ["student1", "Aarav Sharma", "aarav@example.com", "BCA Final Year", "Java Programming", 74, 92],
        ["student1", "Aarav Sharma", "aarav@example.com", "BCA Final Year", "Web Development", 91, 96],
        ["student2", "Meera Singh", "meera@example.com", "BCA Final Year", "DBMS", 63, 76],
        ["student2", "Meera Singh", "meera@example.com", "BCA Final Year", "Java Programming", 58, 72],
        ["student2", "Meera Singh", "meera@example.com", "BCA Final Year", "Web Development", 81, 78],
        ["rohan@example.com", "Rohan Verma", "rohan@example.com", "BCA Final Year", "DBMS", 39, 62],
        ["rohan@example.com", "Rohan Verma", "rohan@example.com", "BCA Final Year", "Java Programming", 44, 59],
        ["isha@example.com", "Isha Patel", "isha@example.com", "BCA Final Year", "DBMS", 95, 98],
        ["isha@example.com", "Isha Patel", "isha@example.com", "BCA Final Year", "Web Development", 93, 97],
        ["kabir@example.com", "Kabir Khan", "kabir@example.com", "BCA Final Year", "Java Programming", 69, 84],
        ["kabir@example.com", "Kabir Khan", "kabir@example.com", "BCA Final Year", "Web Development", 72, 81]
    ];

    records = demo.map((item, index) => ({
        id: `demo-${index + 1}`,
        user: item[0],
        name: item[1],
        email: item[2],
        studentClass: item[3],
        subject: item[4],
        marks: item[5],
        attendance: item[6],
        grade: calculateGrade(item[5]),
        createdAt: new Date(Date.now() - (demo.length - index) * 86400000).toISOString()
    }));

    saveRecords();
}

function makeBadge(title, student, reason) {
    return { title, student, reason };
}

function makeId() {
    return `record-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function isValidPercent(value) {
    return !Number.isNaN(value) && value >= 0 && value <= 100;
}

function animateCounter(id, value) {
    const element = document.getElementById(id);
    if (!element) return;
    const start = Number(element.textContent) || 0;
    const end = Number(value) || 0;
    const duration = 520;
    const startedAt = performance.now();

    function tick(now) {
        const progress = Math.min(1, (now - startedAt) / duration);
        const current = Math.round(start + (end - start) * progress);
        element.textContent = current;
        if (progress < 1) requestAnimationFrame(tick);
    }

    requestAnimationFrame(tick);
}

function logout() {
    localStorage.removeItem(STORAGE_KEYS.user);
    localStorage.removeItem(STORAGE_KEYS.role);
    window.location.href = "index.html";
}

function showMessage(element, text, type) {
    element.textContent = text;
    element.className = `form-message ${type}`;
}

function escapeHtml(value) {
    return String(value)
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#039;");
}
