(() => {
  'use strict';
  const card = document.getElementById('ponyquiz');
  const catalog = window.EquusQuizQuestions;
  if (!card || !Array.isArray(catalog) || catalog.length !== 246) return;
  const $ = id => document.getElementById(id);
  const screens = ['preview','menu','play','result'];
  const soundButton = $('quiz-sound');
  const roundButtons = [...card.querySelectorAll('.quiz-round')];
  const answersBox = $('quiz-answers');
  const progress = card.querySelector('.quiz-progress');
  const progressFill = card.querySelector('.quiz-progress-fill');
  const feedback = $('quiz-feedback');
  const next = $('quiz-next');
  const sounds = Array.from({length: 5}, (_, i) => {
    const audio = new Audio(`equus-assets/sounds/S${i + 1}.wav`);
    audio.preload = 'auto';
    audio.volume = 0.75;
    return audio;
  });
  let muted = false, current = 'preview', count = 10, round = [], index = 0, points = 0, answered = false;
  let playing = null;

  function silence() {
    for (const audio of sounds) {
      audio.pause();
      try { audio.currentTime = 0; } catch (_) { /* Not loaded yet. */ }
    }
    playing = null;
  }
  function playSound(number) {
    if (muted || document.getElementById('spiele').hidden) return;
    if (playing) { playing.pause(); try { playing.currentTime = 0; } catch (_) {} }
    const audio = sounds[number - 1];
    playing = audio;
    try { audio.currentTime = 0; const promise = audio.play(); if (promise) promise.catch(() => {}); } catch (_) { /* Audio availability never blocks the quiz. */ }
  }
  soundButton.addEventListener('click', () => {
    muted = !muted;
    soundButton.setAttribute('aria-pressed', String(muted));
    soundButton.setAttribute('aria-label', muted ? 'Quiz-Ton einschalten' : 'Quiz-Ton stummschalten');
    soundButton.querySelector('span').textContent = muted ? 'Ton aus' : 'Ton an';
    if (muted) silence();
  });
  function scrollToCard() {
    card.scrollIntoView({block:'start', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'});
  }
  function show(screen, focusId, scroll = false) {
    current = screen;
    for (const name of screens) $(`quiz-${name}`).hidden = name !== screen;
    soundButton.hidden = screen === 'preview';
    if (focusId) $(focusId).focus({preventScroll:true});
    if (scroll) scrollToCard();
  }
  function shuffle(array) {
    const result = Array.from(array);
    for (let i = result.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  }
  function selectRound(number, sound = true) {
    count = number;
    for (const button of roundButtons) button.setAttribute('aria-pressed', String(Number(button.dataset.count) === count));
    if (sound) playSound(4);
  }
  for (const button of roundButtons) button.addEventListener('click', () => selectRound(Number(button.dataset.count)));
  selectRound(10, false);
  $('quiz-open').addEventListener('click', () => { playSound(5); show('menu', 'quiz-menu-title', true); });
  $('quiz-close').addEventListener('click', () => { silence(); show('preview', 'quiz-open', false); });
  for (const button of card.querySelectorAll('.quiz-back-menu')) button.addEventListener('click', () => { silence(); show('menu', 'quiz-menu-title', true); });
  $('quiz-start').addEventListener('click', () => {
    if (current !== 'menu') return;
    round = shuffle(catalog).slice(0, count).map(q => ({...q, answers:shuffle(q.answers)}));
    index = 0; points = 0; answered = false;
    playSound(5);
    show('play', null, true);
    renderQuestion();
  });
  function updateStatus() {
    const completed = index + Number(answered);
    $('quiz-position').textContent = `Frage ${index + 1} von ${round.length}`;
    $('quiz-points').textContent = String(points);
    progress.setAttribute('aria-valuemax', String(round.length));
    progress.setAttribute('aria-valuenow', String(completed));
    progressFill.style.width = `${100 * completed / round.length}%`;
  }
  function renderQuestion() {
    answered = false;
    const question = round[index];
    feedback.hidden = true;
    feedback.classList.remove('is-wrong');
    next.hidden = true;
    $('quiz-question').textContent = question.question;
    updateStatus();
    answersBox.replaceChildren();
    for (const [i, answer] of question.answers.entries()) {
      const button = document.createElement('button');
      button.type = 'button'; button.className = 'quiz-answer';
      const letter = document.createElement('span'); letter.className = 'quiz-answer-letter'; letter.textContent = ['A','B','C'][i]; letter.setAttribute('aria-hidden', 'true');
      const label = document.createElement('span'); label.className = 'quiz-answer-label'; label.textContent = answer.text;
      const state = document.createElement('span'); state.className = 'quiz-answer-state'; state.setAttribute('aria-hidden', 'true');
      button.append(letter,label,state);
      button.addEventListener('click', () => answerQuestion(i));
      answersBox.append(button);
    }
    $('quiz-question').focus({preventScroll:true});
  }
  function answerQuestion(chosen) {
    if (current !== 'play' || answered) return;
    answered = true;
    const question = round[index];
    const correct = question.answers[chosen].correct;
    if (correct) points++;
    const solution = question.answers.find(answer => answer.correct);
    for (const [i, button] of [...answersBox.children].entries()) {
      button.disabled = true;
      if (question.answers[i].correct) {
        button.classList.add('is-correct'); button.querySelector('.quiz-answer-state').textContent = '✓';
        button.setAttribute('aria-label', `${question.answers[i].text} – richtig`);
      } else if (i === chosen) {
        button.classList.add('is-wrong'); button.querySelector('.quiz-answer-state').textContent = '×';
        button.setAttribute('aria-label', `${question.answers[i].text} – falsch`);
      }
    }
    $('quiz-feedback-message').textContent = correct ? '⭐ Super gemacht!' : 'Nicht schlimm! Jetzt weißt du es.';
    $('quiz-solution').textContent = `Richtige Antwort: ${solution.text}`;
    feedback.classList.toggle('is-wrong', !correct);
    feedback.hidden = false;
    updateStatus();
    next.hidden = false;
    next.innerHTML = `${index === round.length - 1 ? 'Ergebnis ansehen' : 'Weiter'} <span aria-hidden="true">→</span>`;
    playSound(correct ? 1 : 2);
    next.focus({preventScroll:true});
  }
  next.addEventListener('click', () => {
    if (current !== 'play' || !answered) return;
    if (index + 1 >= round.length) { finish(); return; }
    index++;
    renderQuestion();
  });
  function finish() {
    const ratio = points / round.length;
    const earned = Math.round(ratio * 5);
    const rank = points === round.length ? 'Pony-Profi' : ratio >= 0.6 ? 'Pony-Kenner' : 'Pony-Entdecker';
    const stars = $('quiz-stars');
    stars.replaceChildren();
    stars.setAttribute('aria-label', `${earned} von 5 Sternen`);
    for (let i = 0; i < 5; i++) {
      const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
      svg.setAttribute('viewBox','0 0 24 24'); svg.setAttribute('aria-hidden','true');
      if (i < earned) svg.classList.add('earned');
      const path = document.createElementNS('http://www.w3.org/2000/svg','path');
      path.setAttribute('d','m12 2 3.1 6.3 7 .9-5.1 4.9 1.3 7-6.3-3.3-6.3 3.3 1.3-7L1.9 9.2l7-.9Z');
      svg.append(path); stars.append(svg);
    }
    $('quiz-rank').textContent = rank;
    $('quiz-final-points').textContent = `${points} von ${round.length} Punkten`;
    show('result','quiz-result-title',true);
    playSound(3);
  }
  const games = document.getElementById('spiele');
  new MutationObserver(() => { if (games.hidden) silence(); }).observe(games, {attributes:true,attributeFilter:['hidden']});
  window.addEventListener('pagehide', silence);
})();
