import { VibeKanbanWebCompanion } from 'vibe-kanban-web-companion';
import { format, isPast, isToday, isTomorrow, parseISO, compareAsc } from 'date-fns';

// Apply saved dark mode preference before first render
if (localStorage.getItem('darkMode') === 'true')
    document.documentElement.setAttribute('data-theme', 'dark');

// Todos array (Feature 1)
let todos = JSON.parse(localStorage.getItem('todos') || '[]');
let nextId = todos.length ? Math.max(...todos.map(t => t.id)) + 1 : 1;

function saveTodos() {
    localStorage.setItem('todos', JSON.stringify(todos));
}

// Current filter (Feature 2)
let currentFilter = 'all';

// Sort by due date (Feature 3)
let sortByDueDate = false;

// Sort by priority (Feature 4)
let sortByPriority = false;

// Expanded todos (UI-only, not persisted)
let expandedTodos = new Set();

document.addEventListener('DOMContentLoaded', () => {
    init();
    initVibeKanban();
});

function init() {
    // Wire up add button
    const addBtn = document.getElementById('addBtn');
    const todoInput = document.getElementById('todoInput');

    addBtn.addEventListener('click', addTodo);
    todoInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') addTodo();
    });

    // Wire up filter buttons
    const filterButtons = document.querySelectorAll('.filter-btn[data-filter]');
    filterButtons.forEach(btn => {
        btn.addEventListener('click', () => setFilter(btn.dataset.filter));
    });

    // Wire up sort buttons
    document.getElementById('sortByDueDateBtn').addEventListener('click', toggleSortByDueDate);
    document.getElementById('sortByPriorityBtn').addEventListener('click', toggleSortByPriority);

    // Wire up dark mode toggle
    document.getElementById('darkModeToggle').addEventListener('click', toggleDarkMode);
    updateDarkModeButton();

    // Wire up bulk operations
    document.getElementById('selectAllCheckbox').addEventListener('change', (e) => selectAll(e.target.checked));
    document.getElementById('markAllCompleteBtn').addEventListener('click', markAllComplete);
    document.getElementById('deleteCompletedBtn').addEventListener('click', deleteCompleted);

    renderTodos();
}

function initVibeKanban() {
    const companion = new VibeKanbanWebCompanion();
    companion.render(document.body);
}

// Dark mode
function toggleDarkMode() {
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    if (isDark) {
        document.documentElement.removeAttribute('data-theme');
        localStorage.setItem('darkMode', 'false');
    } else {
        document.documentElement.setAttribute('data-theme', 'dark');
        localStorage.setItem('darkMode', 'true');
    }
    updateDarkModeButton();
}

function updateDarkModeButton() {
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    document.getElementById('darkModeToggle').textContent = isDark ? '☀️' : '🌙';
}

// Bulk operations
function markAllComplete() {
    todos.forEach(t => { t.completed = true; });
    saveTodos();
    renderTodos();
}

function deleteCompleted() {
    const completedIds = todos.filter(t => t.completed).map(t => t.id);
    completedIds.forEach(id => expandedTodos.delete(id));
    todos = todos.filter(t => !t.completed);
    saveTodos();
    renderTodos();
}

function selectAll(checked) {
    todos.forEach(t => { t.completed = checked; });
    saveTodos();
    renderTodos();
}

// Feature 1: Add, toggle, delete todos
function addTodo() {
    const input = document.getElementById('todoInput');
    const dueDateInput = document.getElementById('dueDateInput');
    const prioritySelect = document.getElementById('prioritySelect');
    const text = input.value.trim();

    if (text === '') return;

    todos.push({
        id: nextId++,
        text: text,
        completed: false,
        favorited: false,
        dueDate: dueDateInput.value || null,
        notes: '',
        priority: prioritySelect.value || null
    });

    input.value = '';
    dueDateInput.value = '';
    prioritySelect.value = '';
    saveTodos();
    renderTodos();
}

function toggleTodo(id) {
    const todo = todos.find(t => t.id === id);
    if (todo) {
        todo.completed = !todo.completed;
        saveTodos();
        renderTodos();
    }
}

function toggleFavorite(id) {
    const todo = todos.find(t => t.id === id);
    if (todo) {
        todo.favorited = !todo.favorited;
        saveTodos();
        renderTodos();
    }
}

function deleteTodo(id) {
    expandedTodos.delete(id);
    todos = todos.filter(t => t.id !== id);
    saveTodos();
    renderTodos();
}

// Notes
function toggleExpand(id) {
    if (expandedTodos.has(id)) {
        expandedTodos.delete(id);
    } else {
        expandedTodos.add(id);
    }
    renderTodos();
}

function saveNotes(id, value) {
    const todo = todos.find(t => t.id === id);
    if (todo) {
        todo.notes = value;
        saveTodos();
        updateNotesDot(id);
    }
}

function updateNotesDot(id) {
    const todo = todos.find(t => t.id === id);
    const dot = document.querySelector(`[data-todo-id="${id}"] .todo-notes-dot`);
    if (dot && todo) {
        dot.classList.toggle('hidden', !todo.notes);
    }
}

// Feature 1: Render todos
function renderTodos() {
    // Sync bulk toolbar state
    const toolbar = document.getElementById('bulkToolbar');
    if (todos.length === 0) {
        toolbar.style.display = 'none';
    } else {
        toolbar.style.display = 'flex';
        const allComplete = todos.every(t => t.completed);
        const hasCompleted = todos.some(t => t.completed);
        const cb = document.getElementById('selectAllCheckbox');
        cb.checked = allComplete;
        cb.indeterminate = !allComplete && hasCompleted;
        document.getElementById('deleteCompletedBtn').disabled = !hasCompleted;
        document.getElementById('markAllCompleteBtn').disabled = allComplete;
    }

    const todoList = document.getElementById('todoList');
    const visibleTodos = getVisibleTodos();

    todoList.innerHTML = '';

    visibleTodos.forEach(todo => {
        const li = document.createElement('li');
        li.className = 'todo-item';
        li.dataset.todoId = todo.id;
        if (todo.priority) li.dataset.priority = todo.priority;
        if (todo.completed) li.classList.add('completed');
        if (todo.dueDate && isToday(parseISO(todo.dueDate))) li.classList.add('due-today');

        const dueDateHtml = formatDueDate(todo.dueDate);
        const priorityHtml = todo.priority
            ? `<span class="todo-priority todo-priority--${todo.priority}">${todo.priority[0].toUpperCase() + todo.priority.slice(1)}</span>`
            : '';
        const isExpanded = expandedTodos.has(todo.id);
        const hasNotes = !!(todo.notes);

        li.innerHTML = `
            <div class="todo-row">
                <input type="checkbox" class="todo-checkbox" ${todo.completed ? 'checked' : ''}>
                <span class="todo-text">${escapeHtml(todo.text)}</span>
                ${priorityHtml}
                ${dueDateHtml}
                <span class="todo-notes-dot${hasNotes ? '' : ' hidden'}"></span>
                <button class="todo-expand" title="Toggle notes">${isExpanded ? '▲' : '▼'}</button>
                <button class="todo-favorite${todo.favorited ? ' favorited' : ''}" title="Toggle favorite">${todo.favorited ? '★' : '☆'}</button>
                <button class="todo-delete">Delete</button>
            </div>
            ${isExpanded ? `
            <div class="todo-notes-panel">
                <textarea class="todo-notes-input" placeholder="Add notes...">${escapeHtml(todo.notes || '')}</textarea>
            </div>` : ''}
        `;

        li.querySelector('.todo-checkbox').addEventListener('change', () => toggleTodo(todo.id));
        li.querySelector('.todo-delete').addEventListener('click', () => deleteTodo(todo.id));
        li.querySelector('.todo-expand').addEventListener('click', () => toggleExpand(todo.id));
        li.querySelector('.todo-favorite').addEventListener('click', () => toggleFavorite(todo.id));

        if (isExpanded) {
            const textarea = li.querySelector('.todo-notes-input');
            textarea.addEventListener('input', () => saveNotes(todo.id, textarea.value));
            textarea.addEventListener('blur', () => saveNotes(todo.id, textarea.value));
        }

        todoList.appendChild(li);
    });
}

// Feature 3: Format due date for display
function formatDueDate(dueDateStr) {
    if (!dueDateStr) return '';

    // parseISO handles "yyyy-MM-dd" strings correctly without timezone shifts
    const date = parseISO(dueDateStr);

    let label;
    let cssClass = 'todo-due-date';

    if (isToday(date)) {
        label = 'Due today';
        cssClass += ' due-today';
    } else if (isTomorrow(date)) {
        label = 'Due tomorrow';
    } else if (isPast(date)) {
        label = `Overdue · ${format(date, 'MMM d')}`;
        cssClass += ' overdue';
    } else {
        label = `Due ${format(date, 'MMM d')}`;
    }

    return `<span class="${cssClass}">${label}</span>`;
}

// Feature 2 + 3: Filter and optionally sort todos
function getVisibleTodos() {
    let result;
    if (currentFilter === 'active') {
        result = todos.filter(t => !t.completed);
    } else if (currentFilter === 'completed') {
        result = todos.filter(t => t.completed);
    } else {
        result = [...todos];
    }

    if (sortByPriority) {
        const order = { high: 0, medium: 1, low: 2 };
        result.sort((a, b) => (order[a.priority] ?? 3) - (order[b.priority] ?? 3));
    }

    if (sortByDueDate) {
        result.sort((a, b) => {
            // Todos without a due date go to the bottom
            if (!a.dueDate && !b.dueDate) return 0;
            if (!a.dueDate) return 1;
            if (!b.dueDate) return -1;
            return compareAsc(parseISO(a.dueDate), parseISO(b.dueDate));
        });
    }

    return result;
}

// Feature 2: Set filter and update UI
function setFilter(filter) {
    currentFilter = filter;

    const filterButtons = document.querySelectorAll('.filter-btn[data-filter]');
    filterButtons.forEach(btn => {
        btn.classList.remove('active');
        if (btn.dataset.filter === filter) {
            btn.classList.add('active');
        }
    });

    renderTodos();
}

// Feature 3: Toggle sort by due date
function toggleSortByDueDate() {
    sortByDueDate = !sortByDueDate;
    const btn = document.getElementById('sortByDueDateBtn');
    btn.dataset.active = sortByDueDate;
    btn.classList.toggle('active', sortByDueDate);
    renderTodos();
}

// Feature 4: Toggle sort by priority
function toggleSortByPriority() {
    sortByPriority = !sortByPriority;
    const btn = document.getElementById('sortByPriorityBtn');
    btn.dataset.active = sortByPriority;
    btn.classList.toggle('active', sortByPriority);
    renderTodos();
}

// Utility function to escape HTML
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}
