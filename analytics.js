// GoatCounter event tracking for Hinglish Wordle: fires quiz-started / quiz-completed
// once per day, matching the events the quiz sites send, plus aggregate scoreboard
// events (puzzle-win|puzzle-fail and puzzle-guesses/<n 1-6>) once per finished game.
// Read-only: it watches the game's own localStorage state (key "nyt-wordle-state")
// and never touches game data. Scoreboard events are aggregate: keyed by date, no
// names, no player IDs, and never the answer word.
(function () {
  if (!window.localStorage) return;
  if (/[?&]date=\d{4}-\d{2}-\d{2}/.test(location.search)) return; // past-day play is not the daily quiz

  function today() {
    return new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD, local time
  }

  function fire(name) {
    var t = today();
    var path = name + '/' + t;
    var flag = 'gc_track_' + name + '_' + t;
    try {
      if (localStorage.getItem(flag)) return;
      localStorage.setItem(flag, '1');
    } catch (e) {}
    var tries = 0;
    var attempt = function () {
      try {
        var gc = window.goatcounter;
        if (gc && typeof gc.count === 'function') {
          gc.count({ path: path, title: name + ' (' + t + ')', event: true });
        } else if (++tries < 40) {
          setTimeout(attempt, 250);
        }
      } catch (e) {}
    };
    attempt();
  }

  function done(name) {
    try { return !!localStorage.getItem('gc_track_' + name + '_' + today()); } catch (e) { return true; }
  }

  function sameDay(ts) {
    if (!ts) return false;
    try { return new Date(ts).toLocaleDateString('en-CA') === today(); } catch (e) { return false; }
  }

  var timer = null;
  function check() {
    try {
      var raw = localStorage.getItem('nyt-wordle-state');
      if (raw) {
        var st = JSON.parse(raw);
        if (!done('quiz-started') && sameDay(st.lastPlayedTs) && st.rowIndex > 0) {
          fire('quiz-started');
        }
        if ((st.gameStatus === 'WIN' || st.gameStatus === 'FAIL') && sameDay(st.lastCompletedTs)) {
          if (!done('quiz-completed')) fire('quiz-completed');
          if (!done('puzzle-win') && !done('puzzle-fail')) {
            if (st.gameStatus === 'WIN') {
              fire('puzzle-win');
              var g = 0;
              if (st.boardState && st.boardState.length) {
                for (var i = 0; i < st.boardState.length; i++) {
                  if (st.boardState[i] && st.boardState[i].length) g++;
                }
              }
              if (g >= 1 && g <= 6) fire('puzzle-guesses/' + g);
            } else {
              fire('puzzle-fail');
            }
          }
        }
      }
      if (done('quiz-started') && done('quiz-completed') &&
          (done('puzzle-win') || done('puzzle-fail')) && timer) {
        clearInterval(timer);
        timer = null;
      }
    } catch (e) {}
  }

  check();
  timer = setInterval(check, 3000);
})();
