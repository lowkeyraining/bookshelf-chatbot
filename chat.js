document.addEventListener('DOMContentLoaded', () => {
    lucide.createIcons();

    const chatMessages = document.getElementById('chatMessages');
    const messageInput = document.getElementById('messageInput');
    const sendBtn = document.getElementById('sendBtn');
    const typingIndicator = document.getElementById('typingIndicator');
    const statusText = document.getElementById('statusText');
    const statusDot = document.getElementById('statusDot');
    const modelSelect = document.getElementById('modelSelect');
    const errorMessage = document.getElementById('errorMessage');
    const clearBtn = document.getElementById('clearBtn');
    const genreScreen = document.getElementById('genreScreen');
    const inputArea = document.getElementById('inputArea');
    const startBtn = document.getElementById('startBtn');
    const otherInputWrap = document.getElementById('otherInputWrap');
    const otherText = document.getElementById('otherText');
    const customSelect = document.getElementById('customSelect');
    const selectTrigger = document.getElementById('selectTrigger');
    const triggerLabel = document.getElementById('triggerLabel');
    const customDropdown = document.getElementById('customDropdown');

    const OLLAMA_API_URL = 'http://localhost:11434/api/chat';
    const OLLAMA_TAGS_URL = 'http://localhost:11434/api/tags';

    let conversationHistory = [];
    let isProcessing = false;
    let selectedGenre = null;

    // ── Custom Dropdown Logic ──
    selectTrigger.addEventListener('click', () => {
        customSelect.classList.toggle('open');
    });

    document.addEventListener('click', (e) => {
        if (!customSelect.contains(e.target)) {
            customSelect.classList.remove('open');
        }
    });

    customDropdown.querySelectorAll('.dropdown-option').forEach(option => {
        option.addEventListener('click', () => {
            const value = option.dataset.value;
            const icon = option.dataset.icon;
            const label = option.querySelector('.opt-icon').nextSibling.textContent.trim();

            customDropdown.querySelectorAll('.dropdown-option').forEach(o => o.classList.remove('active'));
            option.classList.add('active');

            selectTrigger.querySelector('.trigger-icon').innerHTML =
                `<i data-lucide="${icon}" style="width:15px;height:15px"></i>`;
            triggerLabel.textContent = label;
            selectTrigger.classList.add('has-value');
            lucide.createIcons();

            customSelect.classList.remove('open');

            if (value === 'other') {
                otherInputWrap.style.display = 'block';
                otherText.focus();
                selectedGenre = null;
                startBtn.disabled = true;
            } else {
                otherInputWrap.style.display = 'none';
                selectedGenre = value;
                startBtn.disabled = false;
            }
        });
    });

    otherText.addEventListener('input', () => {
        const val = otherText.value.trim();
        selectedGenre = val || null;
        startBtn.disabled = !val;
    });

    startBtn.addEventListener('click', () => {
        if (!selectedGenre) return;
        startChat(selectedGenre);
    });

    function startChat(genre) {
        genreScreen.classList.add('hidden');
        chatMessages.classList.remove('hidden');
        typingIndicator.classList.remove('hidden');
        inputArea.classList.remove('hidden');

        window.ACTIVE_GENRE = genre;
        conversationHistory = [];

        addMessage(`สวัสดีครับ! คุณเลือกแนว "${genre}" 📖\n\nผมจะแนะนำหนังสือให้เหมาะกับคุณโดยเฉพาะเลยครับ มีอะไรเพิ่มเติมที่อยากบอกไหม? เช่น อารมณ์ตอนนี้ หรืออยากได้อะไรจากหนังสือเล่มนี้`, 'bot');
        messageInput.focus();
    }

    // ── Ollama ──
    checkOllamaStatus();
    loadAvailableModels();

    async function checkOllamaStatus() {
        try {
            const res = await fetch(OLLAMA_TAGS_URL);
            if (res.ok) {
                statusText.textContent = 'เชื่อมต่อแล้ว';
                statusDot.className = 'status-dot online';
            }
        } catch {
            statusText.textContent = 'ไม่ได้เชื่อมต่อ';
            statusDot.className = 'status-dot offline';
            showError('ไม่สามารถเชื่อมต่อกับ Ollama ได้ กรุณาตรวจสอบว่า Ollama กำลังทำงานอยู่');
        }
    }

    async function loadAvailableModels() {
        try {
            const res = await fetch(OLLAMA_TAGS_URL);
            if (res.ok) {
                const data = await res.json();
                if (data.models?.length > 0) {
                    modelSelect.innerHTML = '';
                    data.models.forEach(m => {
                        const opt = document.createElement('option');
                        opt.value = m.name; opt.textContent = m.name;
                        modelSelect.appendChild(opt);
                    });
                }
            }
        } catch (e) { console.error(e); }
    }

    // ── Send ──
    sendBtn.addEventListener('click', sendMessage);
    messageInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); }
    });

    async function sendMessage() {
        const message = messageInput.value.trim();
        if (!message || isProcessing) return;

        addMessage(message, 'user');
        messageInput.value = '';
        conversationHistory.push({ role: 'user', content: message });

        isProcessing = true;
        sendBtn.disabled = true;
        typingIndicator.style.display = 'flex';
        scrollToBottom();

        const systemPrompt = `คุณคือ "Bookshelf" ผู้ช่วยแนะนำหนังสือที่อ่านกว้าง มีรสนิยม และเข้าใจความรู้สึกของผู้อ่าน
ผู้ใช้สนใจหนังสือแนว: ${window.ACTIVE_GENRE || 'ทั่วไป'}

เมื่อแนะนำหนังสือ ให้บอก:
1. ชื่อหนังสือ (และชื่อภาษาอังกฤษถ้ามี) — ผู้แต่ง
2. แนวและบรรยากาศ
3. เนื้อหาโดยย่อ 2-3 ประโยค
4. เหมาะกับอารมณ์หรือสถานการณ์ไหน

สำคัญมาก: ตอบเป็นภาษาไทยเท่านั้น ห้ามใช้ภาษาอังกฤษในคำตอบ ยกเว้นชื่อหนังสือหรือผู้แต่ง
ใช้ภาษาอบอุ่น เป็นกันเอง เหมือนเพื่อนที่อ่านหนังสือเยอะมากคุยด้วย`;

        try {
            const res = await fetch(OLLAMA_API_URL, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    model: modelSelect.value,
                    messages: [{ role: 'system', content: systemPrompt }, ...conversationHistory],
                    stream: true
                })
            });

            if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);

            typingIndicator.style.display = 'none';
            const botEl = addMessage('', 'bot');
            const msgContent = botEl.querySelector('.message-content');

            const reader = res.body.getReader();
            const decoder = new TextDecoder();
            let botResponse = '';

            while (true) {
                const { done, value } = await reader.read();
                if (done) break;
                for (const line of decoder.decode(value).split('\n')) {
                    if (line.trim()) {
                        try {
                            const json = JSON.parse(line);
                            if (json.message?.content) {
                                botResponse += json.message.content;
                                msgContent.textContent = botResponse;
                                scrollToBottom();
                            }
                        } catch (e) {}
                    }
                }
            }

            conversationHistory.push({ role: 'assistant', content: botResponse });

        } catch (error) {
            typingIndicator.style.display = 'none';
            showError('เกิดข้อผิดพลาด: ' + error.message);
            addMessage('ขออภัยครับ เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง', 'bot');
        } finally {
            isProcessing = false;
            sendBtn.disabled = false;
            messageInput.focus();
            lucide.createIcons();
        }
    }

    function addMessage(text, sender) {
        const div = document.createElement('div');
        div.className = `message ${sender}`;
        const avatar = document.createElement('div');
        avatar.className = 'message-avatar';
        avatar.innerHTML = sender === 'bot'
            ? `<i data-lucide="book" style="width:15px;height:15px"></i>`
            : `<i data-lucide="user" style="width:15px;height:15px"></i>`;
        const content = document.createElement('div');
        content.className = 'message-content';
        content.textContent = text;
        div.appendChild(avatar);
        div.appendChild(content);
        chatMessages.appendChild(div);
        scrollToBottom();
        lucide.createIcons();
        return div;
    }

    function scrollToBottom() { chatMessages.scrollTop = chatMessages.scrollHeight; }

    function showError(msg) {
        errorMessage.textContent = msg;
        errorMessage.style.display = 'block';
        setTimeout(() => { errorMessage.style.display = 'none'; }, 5000);
    }

    clearBtn.addEventListener('click', () => {
        if (!confirm('เริ่มการสนทนาใหม่?')) return;
        conversationHistory = [];
        selectedGenre = null;
        window.ACTIVE_GENRE = null;

        customDropdown.querySelectorAll('.dropdown-option').forEach(o => o.classList.remove('active'));
        selectTrigger.querySelector('.trigger-icon').innerHTML =
            `<i data-lucide="chevron-down" style="width:15px;height:15px"></i>`;
        triggerLabel.textContent = '— เลือกแนวหนังสือ —';
        selectTrigger.classList.remove('has-value');
        otherInputWrap.style.display = 'none';
        otherText.value = '';
        startBtn.disabled = true;
        lucide.createIcons();

        chatMessages.innerHTML = '';
        chatMessages.classList.add('hidden');
        typingIndicator.classList.add('hidden');
        inputArea.classList.add('hidden');
        genreScreen.classList.remove('hidden');
    });

}); // end DOMContentLoaded