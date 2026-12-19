// Intro screen: dark screen + "Start engine" button -> video with sound -> the home page appears.
// Browsers block sound that starts by itself. The visitor's CLICK on the button is what allows the sound.
(function () {
    "use strict";

    var intro = document.getElementById("intro");
    if (!intro) {
        return;
    }

    var video = document.getElementById("introVideo");
    var startButton = document.getElementById("introStartButton");
    var skipStart = document.getElementById("introSkipStart");
    var skipPlaying = document.getElementById("introSkip");
    var muteButton = document.getElementById("introMute");

    var finished = false;

    // Fade the video to black, then fade the black away and let the home page rise in
    function finish() {
        if (finished) {
            return;
        }
        finished = true;

        try { sessionStorage.setItem("rimagineIntroSeen", "1"); } catch (e) { }
        try { video.pause(); } catch (e) { }

        intro.classList.add("intro-fading");

        window.setTimeout(function () {
            document.documentElement.classList.remove("intro-open");
            document.documentElement.classList.add("home-ready");
            intro.classList.add("intro-gone");

            window.setTimeout(function () {
                intro.remove();
            }, 1000);
        }, 700);
    }

    function showMuteState() {
        muteButton.textContent = video.muted ? "🔇" : "🔊";
    }

    function start() {
        intro.classList.add("intro-playing");
        video.muted = false;
        video.volume = 1;
        showMuteState();

        var promise = video.play();
        if (promise !== undefined) {
            promise.catch(function () {
                // The browser refused sound: try again without sound, and if that fails too, just open the site
                video.muted = true;
                showMuteState();
                video.play().catch(finish);
            });
        }
    }

    startButton.addEventListener("click", start);
    skipStart.addEventListener("click", finish);
    skipPlaying.addEventListener("click", finish);

    muteButton.addEventListener("click", function () {
        video.muted = !video.muted;
        showMuteState();
    });

    video.addEventListener("ended", finish);
    video.addEventListener("error", finish); // video file missing or broken: the site still opens

    document.addEventListener("keydown", function (event) {
        if (event.key === "Escape") {
            finish();
        }
    });
})();
