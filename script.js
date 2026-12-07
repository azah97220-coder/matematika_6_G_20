// ===================== Matematika O'yini =====================

// Elementlar
const screens = {
  start: document.getElementById('start-screen'),
  game: document.getElementById('game-screen'),
  end: document.getElementById('end-screen'),
};

const els = {
  startBtn: document.getElementById('start-btn'),
  againBtn: document.getElementById('again-btn'),
  menuBtn: document.getElementById('menu-btn'),
  diffBtns: document.querySelectorAll('.diff-btn'),
  score: document.getElementById('score'),
  questionNumber: document.getElementById('question-number'),
  combo: document.getElementById('combo'),
  lives: document.getElementById('lives'),
  timerBar: document.getElementById('timer-bar'),
  timerText: document.getElementById('timer-text'),
  questionBox: document.getElementById('question-box'),
  num1: document.getElementById('num1'),
  num2: document.getElementById('num2'),
  operator: document.getElementById('operator'),
  feedback: document.getElementById('feedback'),
  answers: document.getElementById('answers'),
  endIcon: document.getElementById('end-icon'),
  endTitle: document.getElementById('end-title'),
  endMessage: document.getElementById('end-message'),
  finalScore: document.getElementById('final-score'),
  finalQuestions: document.getElementById('final-questions'),
  finalCorrect: document.getElementById('final-correct'),
  finalCombo: document.getElementById('final-combo'),
};

const CONFIG = {
  easy: { max: 10, operators: ['+', '-'], time: 12 },
  medium: { max: 20, operators: ['+', '-', '×'], time: 10 },
  hard: { max: 50, operators: ['+', '-', '×', '÷'], time: 8 },
  totalQuestions: 10,
  maxLives: 3,
};

let state = {};
let timerId = null;

// Ovoz effekti (Web Audio API)
let audioCtx = null;
function playTone(type) {
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const freqs = { correct: [523, 659, 784], wrong: [300, 200], tick: [880] };
    const notes = freqs[type] || [440];
    notes.forEach((freq, i) => {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type === 'wrong' ? 'sawtooth' : 'sine';
      osc.frequency.value = freq;
      const start = audioCtx.currentTime + i * 0.09;
      gain.gain.setValueAtTime(0.15, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.18);
      osc.connect(gain).connect(audioCtx.destination);
      osc.start(start);
      osc.stop(start + 0.2);
    });
  } catch (e) { /* ovoz qo'llab-quvvatlanmasa jim o'tadi */ }
}

function showScreen(name) {
  Object.values(screens).forEach(s => s.classList.remove('active'));
  screens[name].classList.add('active');
}

// Tasodifiy son
function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

// Savol yaratish
function generateQuestion(difficulty) {
  const cfg = CONFIG[difficulty];
  const op = cfg.operators[randomInt(0, cfg.operators.length - 1)];
  let num1, num2, answer;

  switch (op) {
    case '+':
      num1 = randomInt(1, cfg.max);
      num2 = randomInt(1, cfg.max);
      answer = num1 + num2;
      break;
    case '-':
      num1 = randomInt(2, cfg.max);
      num2 = randomInt(1, num1); // manfiy bo'lmasligi uchun
      answer = num1 - num2;
      break;
    case '×':
      num1 = randomInt(2, difficulty === 'hard' ? 12 : 9);
      num2 = randomInt(2, difficulty === 'hard' ? 12 : 9);
      answer = num1 * num2;
      break;
    case '÷':
      num2 = randomInt(2, 12);
      answer = randomInt(2, 12);
      num1 = num2 * answer; // butun bo'linish
      break;
  }
  return { num1, num2, op, answer };
}

// Javob variantlarini yaratish
function generateOptions(answer, difficulty) {
  const options = new Set([answer]);
  const spread = difficulty === 'hard' ? 15 : difficulty === 'medium' ? 8 : 5;
  let attempts = 0;
  while (options.size < 4 && attempts < 100) {
    let candidate = answer + randomInt(-spread, spread);
    if (answer < 5) candidate = randomInt(0, 20);
    if (candidate >= 0) options.add(candidate);
    attempts++;
  }
  while (options.size < 4) options.add(options.size + randomInt(1, 30));
  return [...options].sort(() => Math.random() - 0.5);
}

// O'yinni boshlash
function startGame() {
  const difficulty = document.querySelector('.diff-btn.active').dataset.diff;
  state = {
    difficulty,
    score: 0,
    lives: CONFIG.maxLives,
    questionIndex: 0,
    combo: 0,
    bestCombo: 0,
    correctCount: 0,
    timeLeft: CONFIG[difficulty].time,
    current: null,
    answered: false,
  };
  showScreen('game');
  nextQuestion();
}

// Keyingi savol
function nextQuestion() {
  if (state.questionIndex >= CONFIG.totalQuestions || state.lives <= 0) {
    setTimeout(endGame, 500);
    return;
  }

  state.answered = false;
  state.current = generateQuestion(state.difficulty);
  state.timeLeft = CONFIG[state.difficulty].time;

  els.num1.textContent = state.current.num1;
  els.num2.textContent = state.current.num2;
  els.operator.textContent = state.current.op;
  els.questionNumber.textContent = `${state.questionIndex + 1}/${CONFIG.totalQuestions}`;
  els.score.textContent = state.score;
  els.combo.textContent = `${state.combo}×`;
  updateLives();
  updateTimer();

  els.feedback.textContent = '\u00A0';
  els.feedback.className = 'feedback';
  els.questionBox.classList.remove('shake', 'pop');
  bump(els.questionBox, 'fresh');

  // Javob tugmalari (navbat bilan paydo bo'ladi)
  els.answers.innerHTML = '';
  generateOptions(state.current.answer, state.difficulty).forEach((value, i) => {
    const btn = document.createElement('button');
    btn.className = 'answer-btn';
    btn.style.animationDelay = `${i * 0.07}s`;
    btn.textContent = value;
    btn.addEventListener('click', () => handleAnswer(value, btn));
    els.answers.appendChild(btn);
  });

  clearInterval(timerId);
  timerId = setInterval(() => {
    state.timeLeft -= 0.1;
    if (state.timeLeft <= 0) {
      state.timeLeft = 0;
      updateTimer();
      handleAnswer(null, null, true);
      return;
    }
    updateTimer();
  }, 100);
}

function updateTimer() {
  const max = CONFIG[state.difficulty].time;
  const pct = (state.timeLeft / max) * 100;
  els.timerBar.style.width = pct + '%';
  els.timerText.textContent = Math.ceil(state.timeLeft) + ' s';
  els.timerBar.classList.toggle('warning', pct <= 50 && pct > 25);
  els.timerBar.classList.toggle('danger', pct <= 25);
  els.timerBar.parentElement.classList.toggle('urgent', pct <= 20);
  els.timerText.classList.toggle('urgent', pct <= 20);
}

// Animatsiya yordamchilari
function bump(el, className = 'bump') {
  el.classList.remove(className);
  void el.offsetWidth; // reflow — animatsiyani qaytadan ishga tushirish
  el.classList.add(className);
}

function showFloatingScore(points, originEl) {
  const rect = originEl.getBoundingClientRect();
  const el = document.createElement('div');
  el.className = 'float-score';
  el.textContent = `+${points}`;
  el.style.left = rect.left + rect.width / 2 + 'px';
  el.style.top = rect.top + 'px';
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 1200);
}

function launchConfetti() {
  const colors = ['#6c5ce7', '#00b894', '#fdcb6e', '#ff6b6b', '#f093fb', '#55efc4'];
  for (let i = 0; i < 70; i++) {
    const el = document.createElement('div');
    el.className = 'confetti';
    el.style.left = Math.random() * 100 + 'vw';
    el.style.background = colors[Math.floor(Math.random() * colors.length)];
    el.style.animationDuration = (2 + Math.random() * 2) + 's';
    el.style.animationDelay = (Math.random() * 0.8) + 's';
    el.style.borderRadius = Math.random() > 0.5 ? '50%' : '2px';
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 5000);
  }
}

function updateLives() {
  els.lives.textContent = '❤️'.repeat(state.lives) + '🖤'.repeat(CONFIG.maxLives - state.lives);
}

// Javobni tekshirish
function handleAnswer(value, btn, timedOut = false) {
  if (state.answered) return;
  state.answered = true;
  clearInterval(timerId);

  const correct = value === state.current.answer;
  state.questionIndex++;

  // Barcha tugmalarni o'chirish
  els.answers.querySelectorAll('.answer-btn').forEach(b => {
    b.disabled = true;
    if (b.textContent == state.current.answer) b.classList.add('correct');
  });

  if (correct) {
    state.combo++;
    state.bestCombo = Math.max(state.bestCombo, state.combo);
    state.correctCount++;
    const timeBonus = Math.ceil(state.timeLeft);
    const points = 10 + (state.combo - 1) * 5 + timeBonus;
    state.score += points;
    playTone('correct');
    els.feedback.textContent = `✅ To'g'ri! +${points} ball`;
    els.feedback.className = 'feedback correct';
    els.questionBox.classList.add('pop');
    bump(els.score);
    bump(els.combo);
    showFloatingScore(points, els.score);
    if (btn) btn.classList.add('correct');
  } else {
    state.lives--;
    state.combo = 0;
    playTone('wrong');
    els.feedback.textContent = timedOut
      ? `⏰ Vaqt tugadi! Javob: ${state.current.answer}`
      : `❌ Noto'g'ri! Javob: ${state.current.answer}`;
    els.feedback.className = 'feedback wrong';
    els.questionBox.classList.add('shake');
    if (btn) btn.classList.add('wrong');
    updateLives();
    bump(els.lives, 'lost-heart');
  }

  els.score.textContent = state.score;
  els.combo.textContent = `${state.combo}×`;
  setTimeout(nextQuestion, 1200);
}

// O'yinni tugatish
function endGame() {
  clearInterval(timerId);
  const won = state.lives > 0;
  els.endIcon.textContent = won ? '🏆' : '💪';
  els.endTitle.textContent = won ? 'Ajoyib natija!' : 'Yaxshi urinish!';
  els.endMessage.textContent = won
    ? 'Barcha savollarga javob berdingiz!'
    : "Keyingi safar ko'proq ball yig'asiz!";
  els.finalScore.textContent = state.score;
  els.finalQuestions.textContent = state.questionIndex;
  els.finalCorrect.textContent = state.correctCount;
  els.finalCombo.textContent = `${state.bestCombo}×`;
  showScreen('end');
  bump(els.endIcon, 'celebrate');
  if (won) launchConfetti();
}

// Hodisalar
els.startBtn.addEventListener('click', startGame);
els.againBtn.addEventListener('click', startGame);
els.menuBtn.addEventListener('click', () => showScreen('start'));

els.diffBtns.forEach(btn => {
  btn.addEventListener('click', () => {
    els.diffBtns.forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
  });
});

// Enter tugmasi bilan boshlash
document.addEventListener('keydown', e => {
  if (e.key === 'Enter' && screens.start.classList.contains('active')) startGame();
  if (e.key === 'Enter' && screens.end.classList.contains('active')) startGame();
});
