const API_BASE = "https://crm.skch.cz/ajax0/procedure.php";

const App = {
    selectedUser: localStorage.getItem("last_user") || null,
    counts: {},

    async init() {
        await this.fetchUsers();
        await this.fetchDrinks();
        this.bindEvents();
        this.syncOffline();
    },

    async fetchUsers() {
        const res = await fetch(`${API_BASE}?cmd=getPeopleList`);
        const data = await res.json();
        const container = document.getElementById("user-list");
        
        Object.values(data).forEach(user => {
            const isChecked = this.selectedUser == user.ID ? 'checked' : '';
            const html = `
                <label>
                    <input type="radio" name="user_id" value="${user.ID}" ${isChecked}>
                    <span class="user-option">${user.name}</span>
                </label>`;
            container.insertAdjacentHTML('beforeend', html);
        });

        container.addEventListener('change', (e) => {
            this.selectedUser = e.target.value;
            localStorage.setItem("last_user", this.selectedUser);
            document.cookie = `user=${this.selectedUser};max-age=31536000`;
        });
    },

    async fetchDrinks() {
        const res = await fetch(`${API_BASE}?cmd=getTypesList`);
        const data = await res.json();
        const container = document.getElementById("drink-list");

        Object.values(data).forEach(drink => {
            this.counts[drink.typ] = 0;
            const html = `
                <div class="drink-item">
                    <span>${drink.typ}</span>
                    <div class="controls">
                        <button class="btn-step" data-name="${drink.typ}" data-action="minus">−</button>
                        <strong id="val-${drink.typ}">0</strong>
                        <button class="btn-step" data-name="${drink.typ}" data-action="plus">+</button>
                    </div>
                </div>`;
            container.insertAdjacentHTML('beforeend', html);
        });

        container.addEventListener('click', (e) => {
            if (!e.target.classList.contains('btn-step')) return;
            const name = e.target.dataset.name;
            const action = e.target.dataset.action;

            if (action === 'plus') this.counts[name]++;
            else if (this.counts[name] > 0) this.counts[name]--;

            document.getElementById(`val-${name}`).innerText = this.counts[name];
        });
    },

    bindEvents() {
        document.getElementById("main-submit").onclick = () => this.sendData();
    },

    async sendData() {
        if (!this.selectedUser) return alert("Kdo pije?");

        const payload = {
            user: this.selectedUser,
            drinks: Object.keys(this.counts).map(key => ({
                type: key,
                value: this.counts[key]
            }))
        };

        try {
            const response = await fetch(`${API_BASE}?cmd=saveDrinks`, {
                method: "POST",
                body: JSON.stringify(payload)
            });
            if (response.ok) {
                alert("Zapsáno do deníku!");
                this.resetCounters();
            }
        } catch (err) {
            this.saveOffline(payload);
        }
    },

    saveOffline(data) {
        let queue = JSON.parse(localStorage.getItem("pending_coffee") || "[]");
        queue.push(data);
        localStorage.setItem("pending_coffee", JSON.stringify(queue));
        alert("Offline! Uloženo do paměti mobilu.");
    },

    async syncOffline() {
        let queue = JSON.parse(localStorage.getItem("pending_coffee") || "[]");
        if (queue.length === 0) return;

        for (const data of queue) {
            await fetch(`${API_BASE}?cmd=saveDrinks`, {
                method: "POST",
                body: JSON.stringify(data)
            });
        }
        localStorage.removeItem("pending_coffee");
        console.log("Synchronizace dokončena.");
    },

    resetCounters() {
        Object.keys(this.counts).forEach(key => {
            this.counts[key] = 0;
            const el = document.getElementById(`val-${key}`);
            if (el) el.innerText = 0;
        });
    }
};

App.init();