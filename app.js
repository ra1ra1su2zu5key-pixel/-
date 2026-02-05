// App State with Persistence
const loadState = () => {
    const defaults = {
        view: 'home',
        goods: [
            {
                id: 1,
                name: '推しの子 フィギュア A賞',
                price: 18000,
                date: '2026-02-25',
                image: 'https://placehold.co/400x400/FF6B95/white?text=Figure',
                status: 'planned'
            }
        ],
        budget: { limit: 50000 },
        oshi: {
            name: '推し',
            firstPerson: '私',
            personality: 'sweet'
        }
    };

    const saved = localStorage.getItem('otakuapp_state');
    if (saved) {
        try {
            const parsed = JSON.parse(saved);
            // Deep merge for oshi to ensure new fields like personality exist
            return {
                ...defaults,
                ...parsed,
                oshi: { ...defaults.oshi, ...(parsed.oshi || {}) }
            };
        } catch (e) {
            console.error("State load failed", e);
            return defaults;
        }
    }
    return defaults;
};

const state = loadState();

const saveState = () => {
    localStorage.setItem('otakuapp_state', JSON.stringify(state));
};

// DOM Elements
const mainContent = document.getElementById('main-content');
const pageTitle = document.getElementById('page-title');
const navItems = document.querySelectorAll('.nav-item');
const fab = document.getElementById('fab');

// Modals
const modal = document.getElementById('add-modal');
const addForm = document.getElementById('add-goods-form');
const oshiModal = document.getElementById('oshi-modal');
const oshiForm = document.getElementById('oshi-settings-form');

// Routes Configuration
const routes = {
    home: { title: 'ホーム', template: 'view-home', init: initHome },
    calendar: { title: 'カレンダー', template: 'view-calendar', init: initCalendar },
    goods: { title: 'グッズ管理', template: 'view-goods', init: initGoods },
    chat: { title: '推し語り', template: 'view-chat', init: initChat },
    budget: { title: '予算管理', template: 'view-budget', init: initBudget },
    settings: { title: '設定', template: 'view-home', init: () => { } }
};

// Initialize App
document.addEventListener('DOMContentLoaded', () => {
    navigate('home');
    setupNavigation();
    setupModals();
});

// Navigation Logic
function navigate(target) {
    if (!routes[target]) return;

    state.view = target;

    navItems.forEach(item => {
        item.classList.toggle('active', item.dataset.target === target);
    });

    pageTitle.textContent = routes[target].title;

    const templateId = routes[target].template;
    const template = document.getElementById(templateId);

    mainContent.innerHTML = '';
    if (template) {
        const clone = template.content.cloneNode(true);
        mainContent.appendChild(clone);
        routes[target].init();
    }

    if (target === 'goods') {
        fab.classList.remove('hidden');
    } else {
        fab.classList.add('hidden');
    }
}

function setupNavigation() {
    navItems.forEach(item => {
        item.addEventListener('click', (e) => {
            const target = e.currentTarget.dataset.target;
            navigate(target);
        });
    });

    fab.addEventListener('click', () => {
        if (modal) modal.classList.remove('hidden');
        const dateInput = document.getElementById('input-date');
        if (dateInput) dateInput.valueAsDate = new Date();
    });
}

// Modal Logic
function setupModals() {
    // Add Goods Modal
    if (modal) {
        const btnCancel = document.getElementById('btn-cancel');
        if (btnCancel) btnCancel.onclick = () => modal.classList.add('hidden');
        modal.querySelector('.modal-overlay').onclick = () => modal.classList.add('hidden');
        if (addForm) {
            addForm.onsubmit = (e) => {
                e.preventDefault();
                addNewGoods();
            };
        }
    }

    // Oshi Settings Modal
    if (oshiModal) {
        const btnOshiCancel = document.getElementById('btn-oshi-cancel');
        const btnResetChat = document.getElementById('btn-reset-chat');

        if (btnOshiCancel) btnOshiCancel.onclick = () => oshiModal.classList.add('hidden');
        if (btnResetChat) btnResetChat.onclick = resetChatHistory;

        oshiModal.querySelector('.modal-overlay').onclick = () => oshiModal.classList.add('hidden');
        if (oshiForm) {
            oshiForm.onsubmit = (e) => {
                e.preventDefault();
                saveOshiSettings();
            };
        }
    }
}

function addNewGoods() {
    const nameInput = document.getElementById('input-name');
    const priceInput = document.getElementById('input-price');
    const dateInput = document.getElementById('input-date');
    const imageInput = document.getElementById('input-image');

    const newItem = {
        id: Date.now(),
        name: nameInput.value,
        price: parseInt(priceInput.value),
        date: dateInput.value,
        image: imageInput.value,
        status: 'planned'
    };

    const currentSpent = calculateSpent();
    if (currentSpent + newItem.price > state.budget.limit) {
        if (!confirm('予算オーバーです！本当に購入予定に追加しますか？')) return;
    }

    state.goods.push(newItem);
    saveState();
    modal.classList.add('hidden');
    addForm.reset();
    initGoods();
}

function saveOshiSettings() {
    const nameInput = document.getElementById('input-oshi-name');
    const subInput = document.getElementById('input-oshi-sub');
    const typeInput = document.getElementById('input-oshi-personality');

    state.oshi.name = nameInput.value || '推し';
    state.oshi.firstPerson = subInput.value || '私';
    state.oshi.personality = typeInput.value || 'sweet';

    saveState();
    oshiModal.classList.add('hidden');

    const nameDisplay = document.getElementById('chat-oshi-name');
    if (nameDisplay) nameDisplay.textContent = state.oshi.name;

    // Refresh chat if in oshi mode to reflect personality immediately
    if (chatState.mode === 'oshi') {
        switchChatMode('oshi');
    }

    alert(`${state.oshi.name}の設定を保存しました！\n性格: ${typeInput.options[typeInput.selectedIndex].text}`);
}

function resetChatHistory() {
    if (!confirm('チャット履歴をすべて削除しますか？\nこの操作は取り消せません。')) return;

    chatState.history.oshi = [];
    chatState.history.friend = [];

    // If persistent storage is added later, clear it here too
    // localStorage.removeItem('otakuapp_chat_history'); 

    oshiModal.classList.add('hidden');

    if (state.view === 'chat') {
        switchChatMode(chatState.mode); // Reload view
    }

    alert('履歴を削除しました。');
}

// Helpers
function calculateSpent() {
    return state.goods.reduce((acc, item) => acc + item.price, 0);
}

// View Initializers
function initHome() {
    const spent = calculateSpent();
    const remaining = state.budget.limit - spent;
    const percentage = Math.min(100, Math.max(0, (remaining / state.budget.limit) * 100));

    const amountEl = document.querySelector('.budget-text .amount');
    const chart = document.querySelector('.circle');

    if (amountEl) amountEl.textContent = `¥${remaining.toLocaleString()}`;
    if (chart) chart.setAttribute('stroke-dasharray', `${percentage}, 100`);

    const details = document.querySelector('.budget-details');
    if (details) {
        details.innerHTML = `
            <div class="detail-item"><span class="dot spent" style="background:var(--primary)"></span><span>使用予定: ¥${spent.toLocaleString()}</span></div>
            <div class="detail-item"><span class="dot limit" style="background:#eee"></span><span>予算: ¥${state.budget.limit.toLocaleString()}</span></div>
        `;
    }
}

function initGoods() {
    const listContainer = document.getElementById('goods-list');
    if (!listContainer) return;

    const tabPlanned = document.getElementById('tab-goods-planned');
    const tabReserved = document.getElementById('tab-goods-reserved');
    const tabOwned = document.getElementById('tab-goods-owned');

    // Internal state for this view
    let currentFilter = 'planned'; // 'planned', 'reserved', 'owned'

    const renderList = () => {
        listContainer.innerHTML = '';

        let filtered = state.goods.filter(g => {
            if (currentFilter === 'planned') return g.status === 'planned' || !g.status;
            return g.status === currentFilter;
        });

        // Update Tab Styles
        [tabPlanned, tabReserved, tabOwned].forEach(t => t?.classList.remove('active'));
        if (currentFilter === 'planned') tabPlanned?.classList.add('active');
        if (currentFilter === 'reserved') tabReserved?.classList.add('active');
        if (currentFilter === 'owned') tabOwned?.classList.add('active');

        if (filtered.length === 0) {
            listContainer.innerHTML = `<p style="text-align:center; color:#aaa; margin-top:20px;">アイテムがありません</p>`;
            return;
        }

        filtered.sort((a, b) => new Date(a.date) - new Date(b.date)).forEach(item => {
            const card = document.createElement('div');
            card.className = 'card goods-card';

            // Action Buttons based on status
            let actionBtn = '';
            if (item.status === 'planned' || !item.status) {
                actionBtn = `<button class="icon-btn" onclick="updateGoodsStatus(${item.id}, 'reserved')" style="color:var(--secondary)"><span class="material-icons-round">bookmark_add</span></button>`;
            } else if (item.status === 'reserved') {
                actionBtn = `<button class="icon-btn" onclick="updateGoodsStatus(${item.id}, 'owned')" style="color:var(--success)"><span class="material-icons-round">check_circle</span></button>`;
            }

            card.innerHTML = `
                <img src="${item.image}" alt="${item.name}" class="goods-image">
                <div class="goods-info">
                    <div style="display:flex; justify-content:space-between; align-items:start;">
                        <div>
                            <div class="goods-price">¥${item.price.toLocaleString()}</div>
                            <div class="goods-name">${item.name}</div>
                            <div style="font-size: 12px; color: #888;">発売: ${item.date}</div>
                        </div>
                        <div style="display:flex; flex-direction:column;">
                            ${actionBtn}
                            <button class="icon-btn" onclick="deleteGoods(${item.id})" style="color:#aaa"><span class="material-icons-round">delete</span></button>
                        </div>
                    </div>
                </div>
            `;
            listContainer.appendChild(card);
        });
    };

    // Tab Events
    if (tabPlanned) tabPlanned.onclick = () => { currentFilter = 'planned'; renderList(); };
    if (tabReserved) tabReserved.onclick = () => { currentFilter = 'reserved'; renderList(); };
    if (tabOwned) tabOwned.onclick = () => { currentFilter = 'owned'; renderList(); };

    // Initial Render
    renderList();

    // expose helpers to global for onclick access (simple implementation)
    window.updateGoodsStatus = (id, newStatus) => {
        const target = state.goods.find(g => g.id === id);
        if (target) {
            target.status = newStatus;
            saveState();
            renderList();
        }
    };

    window.deleteGoods = (id) => {
        if (confirm('削除しますか？')) {
            state.goods = state.goods.filter(g => g.id !== id);
            saveState();
            renderList();
        }
    };
}

function initBudget() {
    const container = document.querySelector('.view-content');
    if (!container) return;
    const spent = calculateSpent();
    container.innerHTML = `
        <div class="card">
            <h2>予算設定</h2>
            <div style="margin-top:20px;">
                <p>現在の月間予算設定</p>
                <h1 style="color:var(--primary); font-size:32px;">¥${state.budget.limit.toLocaleString()}</h1>
                <p style="color:#888; margin-top:10px;">現在の合計支出予定: ¥${spent.toLocaleString()}</p>
            </div>
        </div>
    `;
}

// Calendar Logic
let currentMonth = new Date();

function initCalendar() {
    renderCalendar(currentMonth);
    const prevBtn = document.getElementById('prev-month');
    const nextBtn = document.getElementById('next-month');
    if (prevBtn) prevBtn.onclick = () => { currentMonth.setMonth(currentMonth.getMonth() - 1); renderCalendar(currentMonth); };
    if (nextBtn) nextBtn.onclick = () => { currentMonth.setMonth(currentMonth.getMonth() + 1); renderCalendar(currentMonth); };
}

function renderCalendar(date) {
    const grid = document.getElementById('calendar-grid');
    const label = document.getElementById('current-month-label');
    const eventList = document.getElementById('calendar-event-list');

    if (!grid || !label || !eventList) return;

    grid.innerHTML = '';
    label.textContent = `${date.getFullYear()}年${date.getMonth() + 1}月`;

    // Events in this month
    const events = state.goods.filter(g => {
        const d = new Date(g.date);
        return d.getMonth() === date.getMonth() && d.getFullYear() === date.getFullYear();
    });

    const firstDay = new Date(date.getFullYear(), date.getMonth(), 1).getDay();
    const daysInMonth = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();

    for (let i = 0; i < firstDay; i++) grid.appendChild(document.createElement('div'));

    for (let d = 1; d <= daysInMonth; d++) {
        const dayEl = document.createElement('div');
        dayEl.className = 'cal-day';
        dayEl.textContent = d;

        const today = new Date();
        if (today.getDate() === d && today.getMonth() === date.getMonth() && today.getFullYear() === date.getFullYear()) {
            dayEl.classList.add('today');
        }

        const dayEvents = events.filter(e => new Date(e.date).getDate() === d);
        if (dayEvents.length > 0) {
            dayEl.classList.add('has-event');
            dayEl.onclick = () => showDayEvents(d, dayEvents);
        }
        grid.appendChild(dayEl);
    }

    eventList.innerHTML = '<h3>今月の予定</h3>';
    if (events.length === 0) {
        eventList.innerHTML += '<p style="color:#aaa; font-size:14px;">予定はありません</p>';
    } else {
        events.sort((a, b) => new Date(a.date) - new Date(b.date)).forEach(e => {
            const div = document.createElement('div');
            div.className = 'card';
            div.style.padding = '12px';
            div.style.marginBottom = '8px';
            div.innerHTML = `<div style="font-weight:bold; font-size:14px;">${new Date(e.date).getDate()}日 ${e.name}</div><div style="font-size:12px; color:var(--primary);">¥${e.price.toLocaleString()}</div>`;
            eventList.appendChild(div);
        });
    }
}

function showDayEvents(day, events) {
    alert(`${day}日の予定:\n` + events.map(e => `・${e.name}`).join('\n'));
}

// Chat Logic (Advanced AI with Split Modes)
let chatState = {
    mode: 'oshi', // 'oshi' or 'friend'
    history: {
        oshi: [],
        friend: []
    }
};

function initChat() {
    const input = document.getElementById('chat-input');
    const sendBtn = document.getElementById('btn-send-chat');
    const settingBtn = document.getElementById('btn-chat-settings');
    const tabOshi = document.getElementById('tab-mode-oshi');
    const tabFriend = document.getElementById('tab-mode-friend');

    // Initialize Tabs
    if (tabOshi && tabFriend) {
        // Restore last mode if in session (optional, here defaults to oshi)
        switchChatMode(chatState.mode);

        tabOshi.onclick = () => switchChatMode('oshi');
        tabFriend.onclick = () => switchChatMode('friend');
    }

    // Initialize Settings
    if (settingBtn) {
        settingBtn.onclick = () => {
            if (oshiModal) oshiModal.classList.remove('hidden');
            document.getElementById('input-oshi-name').value = state.oshi.name || '';
            document.getElementById('input-oshi-sub').value = state.oshi.firstPerson || '';
            document.getElementById('input-oshi-personality').value = state.oshi.personality || 'sweet';
        };
    }

    // Input Handling
    if (!input || !sendBtn) return;

    const sendMessage = () => {
        const text = input.value.trim();
        if (!text) return;

        // Add User Message
        addMessageToUI(text, 'user');
        saveMessageToHistory(text, 'user');

        input.value = '';

        // Advanced AI Response
        const delay = 1000 + Math.random() * 2000; // Human-like delay 1-3s
        setTimeout(() => {
            const response = generateDeepAIResponse(text, chatState.mode);
            addMessageToUI(response, 'ai');
            saveMessageToHistory(response, 'ai');
        }, delay);
    };

    sendBtn.onclick = sendMessage;
    input.onkeypress = (e) => {
        if (e.key === 'Enter') sendMessage();
    };
}

function switchChatMode(mode) {
    chatState.mode = mode;

    // Update Tabs
    document.querySelectorAll('.chat-tab').forEach(tab => {
        tab.classList.toggle('active', tab.dataset.mode === mode);
    });

    // Update Header
    const title = document.getElementById('chat-header-title');
    if (title) title.textContent = mode === 'oshi' ? `${state.oshi.name}` : '愛でる会（ファン友）';

    // Clear and Reload History
    const container = document.getElementById('chat-container');
    container.innerHTML = '';

    // Load History or Default Welcome
    const history = chatState.history[mode];
    if (history.length > 0) {
        history.forEach(msg => addMessageToUI(msg.text, msg.type));
    } else {
        // Initial Greeting
        const greeting = mode === 'oshi'
            ? `やっほー、${state.oshi.firstPerson}だよ！今日はどうしたの？✨`
            : `お疲れ様〜！今日も推しが尊いね...語ろ！🍻`;
        addMessageToUI(greeting, 'ai');
    }
}

function addMessageToUI(text, type) {
    const container = document.getElementById('chat-container');
    if (!container) return;

    const msgDiv = document.createElement('div');
    msgDiv.className = `message ${type} fade-in`;

    let content = '';
    if (type === 'ai') {
        const initial = chatState.mode === 'oshi' ? state.oshi.name[0] : '友';
        const color = chatState.mode === 'oshi' ? 'var(--primary)' : 'var(--secondary)';
        content += `<div class="avatar" style="background:${color}; color:white;">${initial}</div>`;
    }

    content += `<div class="bubble">${text}</div>`;
    msgDiv.innerHTML = content;

    container.appendChild(msgDiv);
    container.scrollTop = container.scrollHeight;
}

function saveMessageToHistory(text, type) {
    if (chatState.history[chatState.mode].length > 50) {
        chatState.history[chatState.mode].shift(); // Keep last 50
    }
    chatState.history[chatState.mode].push({ text, type });
}

// Advanced AI Logic
function generateDeepAIResponse(text, mode) {
    const oshi = state.oshi.name;
    const me = state.oshi.firstPerson;
    const type = state.oshi.personality;

    const t = text.toLowerCase();

    // 1. OSHI MODE (Personality Based)
    if (mode === 'oshi') {
        const templates = getPersonalityTemplates(type, me, oshi);

        // Match specific patterns
        if (t.match(/(好き|愛してる|結婚)/)) return pick(templates.love);
        if (t.match(/(疲れた|しんどい|仕事|学校)/)) return pick(templates.cheer);
        if (t.match(/(おはよう|おやすみ)/)) {
            return t.includes('おはよう') ? templates.greeting.morning : templates.greeting.night;
        }
        if (t.match(/(辛い|泣きたい)/)) return pick(templates.sad);
        if (t.match(/(褒めて|えらい|頑張った)/)) return pick(templates.praise);

        return pick(templates.random);
    }

    // 2. FRIEND MODE (Deep Dive)
    if (mode === 'friend') {
        // Deep Dive Questions Logic
        if (t.match(/(尊い|神|顔がいい|無理)/)) {
            const deepQuestions = [
                `待ってそれな...特にどの瞬間がヤバかった？`,
                `わかりみが深い...😭 どこが一番刺さった？`,
                `それ！！！！具体的にどのビジュ？`,
                `わかる...言葉にならないよね...どのへんが一番好き？`
            ];
            return pick(deepQuestions);
        }

        if (t.match(/(ガチャ|課金|チケット)/)) {
            return `物欲センサーまじで仕事しすぎ...いくら溶かした？💸`;
        }

        if (t.match(/(ライブ|イベント|現場)/)) {
            return `現場しか勝たんよね！✨ セトリで何が一番湧いた？`;
        }

        // Generic Empathy + Question
        const friendChats = [
            `推しが尊すぎて辛い...最近なんか供給あった？`,
            `それな〜！あ、そういえば例のあれ見た？`,
            `わかりみ...語り合えるの最高かよ...🥺 他に尊いエピソードある？`,
            `草ww それでどうなったん？`
        ];
        return pick(friendChats);
    }

    return "...";
}

function getPersonalityTemplates(type, me, oshiName) {
    const common = {
        sweet: {
            love: [`えへへ、${me}も${oshiName}のこと大好きだよ！`, `もっと言って？嬉しいな♪`, `ずっと一緒にいようね！`],
            cheer: [`よしよし、頑張ったね！${me}がそばにいるよ。`, `無理しないで？${me}心配になっちゃう...`],
            sad: [`泣かないで...${me}が抱きしめてあげる。`, `大丈夫だよ、${me}はずっと味方だからね。`],
            praise: [`えらいえらい！${me}の自慢だよ！`, `すごーい！${me}も鼻が高いな♪`],
            greeting: { morning: `おはよう！今日もいい日になりますように✨`, night: `おやすみ〜、夢の中でも遊ぼうね💤` },
            random: [`ねぇねぇ、次はいつ会えるの？`, `今日、君のこと考えてたんだ〜`, `えへへ、なでなでして？`]
        },
        tsundere: {
            love: [`べ、別に嬉しくなんか...///`, `勘違いしないでよね！...${me}も、嫌いじゃないけど。`, `はいはい、わかったから///`],
            cheer: [`あんたが倒れたら${me}が困るんだから...休めば？`, `...これやる。元気出しなさいよ。`],
            sad: [`...ほら、貸しなさいよ（ハンカチ）。`, `泣くなんて柄じゃないでしょ。バカ。`],
            praise: [`...ふん、やるじゃん。見直してあげてもいいわよ。`, `ま、当然の結果ね。${me}が選んだやつなんだから。`],
            greeting: { morning: `おそい！いつまで寝てんのよ！`, night: `さっさと寝なさいよ。おやすみ。` },
            random: [`...何見てんのよ？`, `暇なら相手してあげなくもないけど？`, `べ、別に寂しくなんてなかったし！`]
        },
        cool: {
            love: [`ありがとう。${me}もだよ。`, `...ああ、愛してる。`, `ふっ...君には敵わないな。`],
            cheer: [`無理は禁物だ。たまには息抜きも必要だよ。`, `...そばにいる。安心しろ。`],
            sad: [`涙を拭いて。君の笑顔が一番好きだから。`, `話なら聞くぞ。${me}でよければ。`],
            praise: [`よくやったな。誇らしいよ。`, `素晴らしい成果だ。自信を持っていい。`],
            greeting: { morning: `おはよう。支度はできたか？`, night: `おやすみ。いい夢を。` },
            random: [`...どうした？`, `君といると、落ち着くな。`, `次の予定はいつだ？`]
        },
        genki: {
            love: [`うおおお！${me}も超大好きだぜーー！！`, `照れるっしょ！よし、ハグしようぜ！`, `お前は俺の最高のパートナーだ！`],
            cheer: [`大丈夫か！？困ったときはいつでも呼べよな！`, `元気出せって！焼肉でも行くか！？`],
            sad: [`おいおい、泣くなよ〜！${me}まで悲しくなるだろ？`, `俺が全部吹き飛ばしてやるよ！元気だせ！`],
            praise: [`すっげえじゃんか！！天才か！？`, `やっぱお前は最高だな！！`],
            greeting: { morning: `おっはよー！！今日も全開でいくぜ！`, night: `おやすみ！明日も楽しもうぜ！` },
            random: [`腹減ったな〜！`, `なぁなぁ、遊び行こうぜ！`, `今日もいい天気だな！`]
        },
        prince: {
            love: [`愛しているよ、私のお姫様（王子様）。`, `君の瞳に乾杯...なんてね。`, `君といられる私は、世界一の幸せ者だ。`],
            cheer: [`おや、顔色が悪いよ？少し休もうか。`, `君が辛いと私の心も痛むんだ。`],
            sad: [`涙は宝石よりも美しいけれど、君には笑顔が似合うよ。`, `さあ、私の胸でお泣き。`],
            praise: [`素晴らしいね。さすが私の選んだ人だ。`, `よく頑張ったね。ご褒美にキスをあげようか？`],
            greeting: { morning: `おはよう、私の愛しい人。`, night: `おやすみ。夢の中でも君を迎えに行くよ。` },
            random: [`今日も美しいね。`, `手、繋いでもいいかい？`, `君のためなら、何でもできる気がするよ。`]
        }
    };
    return common[type] || common.sweet;
}

function pick(array) {
    return array[Math.floor(Math.random() * array.length)];
}
